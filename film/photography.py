import gc
import hashlib
import os
import sys
import time
from pathlib import Path

# Wan image-to-video. Only offline code and hashed weights, no inference service.
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
sys.path.insert(0, str(Path("../ComfyUI").resolve()))
import av
import comfy.latent_formats
import comfy.model_sampling
import numpy as np
import torch
from comfy import model_management as mm
from comfy import sample, sd, utils
from fetch_restoration import folder, models

studio = folder.parent
index = studio / "wan"
index.mkdir(exist_ok=True)
torch.set_num_threads(4)

negative = "low quality, static image, CGI, three dimensional render, computer graphics, oversaturated, distorted reflection, plastic surfaces, jitter, watermarks, titles, text, time lapse, glitch, artificial, mutated, deformed, duplicated, morphing, excessive motion, smeared, soft focus, still frame, frozen, blur, aggressive camera move, dissolving objects, unnatural motion"

# Shot identifiers 00-47 refer to the first unit, 48+ to the new production.
action = {
    172: "A candid home movie. The siblings laugh naturally together for just an instant. They lean their heads closer together, eyes gently closing as they laugh. A breeze lifts strands of her hair, the sunset through it diffusing warm golden light. Soft shoulder camera, close up without talking.",
    0: "Side view of the woman in the orange jumpsuit. She turns slowly to look anxiously down the passageway past the lens. The people behind her are hurriedly evacuating. Subtle handheld camera movement.",
    1: "Wide tracking view. The small beacon, a rigid mechanical object, slowly drifts towards the lower edge of the frame, rotating very gently, sun glinting on the antenna. Planetary clouds slip past below.",
    2: "Side view. Two small silver probes on slightly different trajectories accelerate forward in the same direction, their thrusters leaving blue exhaust behind. The camera moves smoothly with them.",
    3: "The soft golden translucent mist slowly billows in a gentle drift across the stars outside a heavy metal window. A few fixed pinpoints of starlight visible through softly glowing amber haze. Gentle steady push forwards, constant diffuse light.",
    4: "The camera arcs slowly to the right past the sunlit weathered surface of the orbiting communications relay. The intricate solar panels are mechanically rigid.",
    5: "Macro tracking shot. A single brass watch balance wheel rocks rhythmically back and forth on a rigid central axle. The rim goes in and out of focus, the fine pinions glint as they turn.",
    6: "A single pilotless scout with two thin rigid solar panels slowly banks away from us as soft curtains of green aurora ripple on the planet behind it. Smooth tracking shot.",
    7: "Close macro tracking past the metal tuning knobs and glass face of an old oscilloscope. The green trace moves and changes shape. The camera slides smoothly right.",
    8: "A smooth macro tracking shot glides a few inches around a wafer in a heavy glass block between a pair of rigid laboratory lenses. A tiny violet glint catches on the wafer and fades. The front lens of the receiver remains a deep black. Controlled reflections glide over the smooth surfaces of the motionless apparatus.",
    9: "The station scientist in orange carefully adjusts a small control, looking concerned, then looks up toward the indicator lamps on the control panel. Lateral dolly past her profile.",
    10: "Exhausted adult brother and sister wearing spacesuits hug one another tightly. She relaxes against his shoulder and closes her eyes, overcome with relief. The camera moves slowly around them, crew behind them moving, smiling.",
    11: "An expansive space rescue ship glides past Earth. The camera tracks across the hull of the ship, the blue planet moving in the background.",
    12: "A low, wide tracking shot close to the deck. Three adults in orange spacesuits sprint down a metal passage, running straight away from the camera toward an open, illuminated hatch. Fast strides, their shoulders and hips move and their boots alternate in contact with the metal floor. The low camera rushes in behind them as the crew evacuates through swirling red smoke. Overhead lights stay an even, deep red.",
    13: "Close through a closed astronaut visor. The man blinks and looks down, reflections of the planet move slightly across his glass visor as his head turns. A tiny bead of perspiration runs down his temple.",
    14: "Macro tracking shot. The pilot's one gloved hand gently pushes the two parallel metal levers forward in sync, blue cabin light catching the mechanisms.",
    15: "Over the pilot's shoulder. He leans forward as thick clouds of luminous amber dust swirl across the outside of the viewport. The interior stays dark and the metal frame is rigid.",
    16: "An aborted approach high in orbit over a rust red planet. From the fixed red docking collar at left we see the massive blue-lit docking ring of the relay sailing slowly away, directly to the right. A gap of black space opens between them. The sunlight glides across the hard edges of the metal and dish, rigid spacecraft structure. A very slow relative drift apart.",
    17: "Close up of an open antique pocket watch resting in the palm of a black glove. It tilts slightly in the light as the tiny brass gears turn, glinting. Intricate detail.",
    19: "The flight director wearing headphones listens carefully with her eyes closed. Her eyes open as she looks up towards the screen. Very slight change of expression. The lines on a blurred oscilloscope flicker quietly. Quiet dolly. Her mouth remains closed.",
    20: "The camera moves along a translucent violet crystal held in a laboratory rig. Slender purple caustics skim across fixed metal surfaces, refracted light shimmering subtly.",
    21: "A very slow smooth camera dolly straight towards a panel of exactly 40 identical small glass lamps. Five rows of eight dim cyan lights. Their little filaments burn steadily inside the transparent glass bulbs. Moving soft reflection on the steel rim and copper. Fixed arrangement. A gentle push forward filling the picture with the whole steel panel. No people.",
    22: "From behind two exhausted astronauts, a man and a woman. They stand side by side watching the golden sun rising over the edge of Earth. She slowly leans towards his shoulder, quiet restrained emotion.",
    23: "A pilot glances across the cockpit as a mechanical optic reflects a moving glint of blue light. Shallow focus. Gentle arc to the left.",
    24: "A white ring-shaped orbital research station glides slowly over a blue planet. Many tiny sparkling pieces of debris float past the camera, the station rotates very slowly, emergency lights blink.",
    25: "Tracking shot of a space shuttle banking slowly over the curved cloud deck of a blue planet, reflections sliding across its windows. Sunlight rakes along the hull.",
    26: "The camera follows a pair of rigid unmanned space probes accelerating forward into the distance. The two engines glow a brighter blue, one probe overhauling the other.",
    27: "A cargo ship on a straight course gradually disappears into a turbulent amber cloud, rolling orange vapor sweeping over the unlit mechanical hull.",
    28: "Two docking collars slowly close the narrow gap between them. Close tracking shot over the interlocking rigid metal parts in a vacuum, small red and blue lights reflecting across the steel.",
    29: "A single small brass bob attached to the lower end of a spring oscillates vertically by a very short distance inside a stationary glass cylinder. The camera is locked and the rest of the rig stays still.",
    30: "A solar-powered scout with two rigid flat solar panels gradually banks sideways through an emerald aurora over a planet, moving steadily away from us on a luminous curving trail.",
    31: "A large radio dish slowly tilts upward and the camera tracks across it as blue curtains of light ripple in the distant night sky.",
    32: "A woman engineer in safety glasses leans over a precision optical bench, glances to her left and focuses her attention on a tiny light inside the sensor. Reflected light brushes over her face.",
    33: "A massive rigid wheel-shaped orbital station turns slowly and steadily in the darkness of space. Six solid steel spokes keep the hub in place. Steady windows glow teal on the rim as a subtle dolly moves past the ring. Steady diffuse frontal lighting on the matte white surface. Photographic realism.",
    34: "The glowing blue engines on the rescue vessel ignite, the ship slowly shrinks as it moves smoothly away towards Earth. The sun rises gradually over a sharply curved horizon.",
    35: "Tight closeup of the central optical lens of the flight computer. The mechanical iris contracts smoothly as a tiny blue focus light brightens and dims. The camera arcs slightly, a glint on the lens.",
    36: "A rigid silver robotic arm slowly retracts, drawing a blinking gold beacon closer into the dark metal cargo hold. A planet glides past below. The person in the foreground watches.",
    37: "Viewed from inside the cockpit, two tiny silver spacecraft continue forward in formation through the glowing cyan boundary beyond the glass. The seated pilot turns to look. Tracking camera.",
    38: "A silver pressure vessel flies smoothly up and away from the golden cloud layer behind. Sunlight skims the hull as the turbulent glowing storm recedes.",
    39: "Extreme closeup of a single circular pressure door, three metal latches turn firmly into place. The indicator lamps glow a steady green. The camera pushes in gently, stopping with a slight judder.",
    40: "In extreme close up, the tiny brass gears mesh cleanly and a single balance wheel turns back and forth. Three small warm glass indicator lamps glow, reflecting in the polished brass.",
    41: "A small square white spacecraft with rigid wings glides straight towards us, getting a little larger as it approaches the center of the circular receiver. It stays perfectly centered, level and still. Green aurora shimmers far in the distance over a slowly receding curved horizon. Steady fixed camera.",
    42: "A woman in an orange flight suit listens silently, smiling with her eyes closed, her cheek pressed against a black radio handset. Her lips stay closed. Her shoulders relax as a single tear trickles down her cheek.",
    43: "The camera glides past a bank of glass detector lenses. The fourth detector catches a single sharp violet pulse of light that blooms across the lens then quickly fades.",
    44: "A crowd of exhausted adult survivors in orange flight suits walk towards us through a metal airlock smiling in relief. Two in front share a look, the camera tracks backward. Natural restrained expressions.",
    45: "Two astronauts stand in warm rain. They turn their heads skywards and smile. Their arms stay low. Raindrops fall through warm sunlight, rain on skin and fabric, damp hair.",
    46: "A worried pilot turns to look forward out the spacecraft window. The red light reflects across the glass.",
    47: "A gloved hand reaches for a switch. The red light glints off the glass.",
    48: "The tiny gold box rapidly shrinks and drifts away towards the upper right OUT OF REACH of the OPEN stationary metal claws at bottom center. The distance between the glowing red point and the motionless gripper increases. The camera is fixed, watching the beacon recede into the distance and vanish.",
    49: "The two small cylindrical research probes move apart, only one of them has a bright engine. One banks and leaves the frame, reflected in the dark glass of the port.",
    50: "A locked macro view of one upright stationary glass tube about to run dry. The golden fluid is being sucked down the pipe, getting lower and lower until the glass is empty except for a few tiny bubbles. The camera stays still. Empty room. Soft red glow from the background.",
    51: "A metal hook approaches the misaligned slot but misses. The two rigid pieces then move slowly apart, revealing an increasing gap. Red warning light glints on the metal edges.",
    52: "Macro photography of a tiny watch balance wheel with a ruby bearing in very low lamplight. The wheel is turning back and forth erratically at first, then it slows and sticks. A shadow falls over the gears and the last glimmer of light dies away as the camera pushes closer.",
    53: "An unmanned satellite passes obliquely across the window moving upwards and to the RIGHT, one wing goes out of view. The single rigid square module and its two outstretched solar panels drift off course together as one solid object, tilting clockwise very gently. Bright glints of sunlight on cold metal. Green aurora above the planet outside. Locked camera behind a circular porthole.",
    54: "Closeup of the woven metal grille of an analog receiver. Racking focus from the speaker grille to headphones resting beside it as the single purple light dims.",
    55: "A very slow camera move along the steel and black glass of an unlit optical sensor. The three indicator lamps stay dark. Dim purple light reflects on the edges.",
    56: "Down a row of tiny glass bulbs the last two illuminated filaments fade away. The distant amber lamp dims. The darkness becomes still as the camera dollies close.",
    57: "The tiny blue Earth drifts slowly away to the side against deep black outside the icy window. Focus pulls to the frost and small scratches on the glass.",
    58: "Two small loose metal nuts drift past camera in a dark zero gravity corridor. A dim emergency light pulses behind, reflected in the spinning metal.",
    59: "A stationary battered white reentry capsule in an open meadow in pouring golden rain. The camera glides past wet grass blades, the wind blowing waves through the grass, backlit raindrops.",
    60: "Close-up. A dark haired astronaut suddenly looks downward through the window, his eyes following something just out of reach. A troubled blink. Fragments of reflected sunlight move across the glass.",
    61: "Profile of a weary male astronaut. He frowns, swallows, and very slightly lowers his head, blinking in dismay. Warm red light slowly pulses behind him.",
    62: "Over a man's shoulder. His head turns as he watches the green glow of the aurora gently drifting over the edge of a planet through a circular window.",
    63: "A weary man with a mustache looking out the window of a spacecraft blinks and closes his eyes, his faint reflection on the glass moving with him. A distant Earth. The camera moves a few centimeters.",
    64: "Close side profile of a worried flight director sitting very quietly. She is listening in silence. Her lips stay pressed firmly together throughout. She blinks, narrows her eyes and looks up a little. A blue monitor at her desk brightens, reflected in the wet surface of her eyes. Steady very slow dolly, sharp focus on the nearer eye.",
    65: "An officer in a dark work shirt watches from a mezzanine as engineers hurry below in the busy control room. Camera moves forward past her shoulder. Natural practical lighting.",
    66: "A woman leans forward over the console in front of her, looks down, then sighs and slowly shakes her head in disappointment. Blurred engineers move behind her.",
    67: "The woman in clear protective goggles watches a dark optical instrument expectantly in purple light. She blinks, turns her head slightly and glances towards a console.",
    68: "An exhausted woman in an orange spacesuit listens to a microphone, tears welling in her eyes. She blinks and bites her lower lip in silence waiting for the message.",
    69: "In an intimate close-up of an older woman in the dark behind a window, she watches silently, looks down and slowly closes her eyes in disappointment. A faint reflection moves over the dark glass. Amber back light, tiny hairs catching the light as she breathes. The camera moves in very gently, the face stays sharp, her mouth closed.",
    70: "A woman in an orange pressure suit looks up sharply towards the noise of a hatch to her left, the camera tracking her glance. The red light overhead flickers once.",
    71: "A weary woman with dark curly hair rests her forehead against a wall, her eyes closed. A long breath and a tiny worried frown, glints of warm golden light.",
    72: "Profile. The adult woman closes her eyes and tips her face up, letting real droplets of rain stream down her forehead and cheeks. She exhales a small silent smile, shoulders relaxing. Her dark wet curls move in the breeze. Close focus in beautiful warm rain.",
    73: "In warm pouring rain, the tired dark haired man in the harness turns his eyes towards his sister and smiles with quiet relief. A real raindrop runs down his face. The breeze moves his dark wet hair.",
    74: "A lingering locked wide view of two exhausted astronauts seated together in a field, shown from behind. She rests her head quietly against his shoulder. They gaze into the distance. Rain falls gently through real sunlight over the valley. The tall wet grass ripples in the foreground, fine mist moves above distant hills. Extremely slow camera drift backwards. Deep focus, two still figures in the center, the warm sun breaking through far clouds.",
    75: "Macro shot of a still pocket watch resting in the wet grass. Light glistens on tiny beads of water on the open watch. The tips of grass behind it sway softly in a gentle breeze, sunlight sparkles on each drop. The camera glides very slowly toward the watch, which remains perfectly still. The watch hands remain still. Very shallow depth of field, quiet atmosphere.",
    76: "Locked macro shot. A SINGLE hanging weight made from brass visibly bounces vertically up and down on the end of its thin silver spring. The spring shortens and lengthens as the brass sphere oscillates up and down. The background and the camera stay completely fixed.",
    77: "The engraved gold pocket watch stays firmly attached to the orange strap, fully closed. The flight suit rises a little and falls with every breath. Very gentle push in on the delicate engraving as warm amber light glints softly across the gold. Contained quiet emotion, a macro tracking shot of the closed watch alone.",
    78: "Three tiny vacuum tubes glow amber in a row, their tungsten filaments slowly getting brighter, reflecting across the rough instrument panel. A slight forward dolly, rack focus across three lamps.",
    79: "Tight tracking shot along a small industrial steel sliding bolt fully engaged in a square bronze housing behind a scratched protective glass panel. The heavy steel parts are already interlocked and remain that way, just a tiny settling vibration as a green indicator shines steadily. Camera glides a few centimeters closer, specular highlights sliding smoothly along the metal. Completely deserted automated machinery in space.",
    80: "Viewed from the side, the metal mechanical gripper slowly settles around the floating gold satellite. A red beacon light blinks. Distant blue horizon gliding across the background.",
    81: "The two cylindrical spacecraft fly away together, their two blue exhaust plumes steady as they smoothly approach the green light in the distance. Both scouts recede in formation, staying separate and parallel. The planet drifts smoothly out below. The sunlight glances across both curved metal hulls. Camera follows the approach.",
    82: "The hull of the vessel flies out of a cloud of golden particles into clear space. Small eddies of dust roll off the edges of the hull into the darkness.",
    83: "The exposed metal docking collars slowly move together, their steel flanges coming into gentle contact. Hard sunlight reflects across the stationary hardware.",
    84: "Macro camera move. Bright amber bulbs glow in sequence. Shifting focus along their thin tungsten filaments, the old clock clearly ticking behind.",
    85: "A small rigid metal satellite slowly glides into the center of the round opening in the receiver in carefully aligned straight flight. The green glow of aurora fades behind it.",
    86: "An oscilloscope plays back a series of three bright green notes against the dark rounded glass. Light reflections slide over worn chrome switches and dials as the camera tracks across the radio receiver.",
    87: "Four lenses in an optical receiver, only the outermost one catches a sharp flash of violet light, followed by the glow slowly fading. The camera gently moves from left to right along the rigid laboratory bench.",
    88: "The two metal doors slowly slide wide OPEN, a widening gap revealing a long bright softly blurred corridor with ceiling lights. Golden light falls across the grey hair of the older woman seen entirely from behind. She steps forward slowly and the camera follows behind her into the light. A few strands of hair lift gently in the breeze. Continuous view from behind her shoulders, soft focus in the background, hopeful, warm atmosphere.",
    89: "In a crowd at the entryway of a spaceship, exhausted evacuees in orange flight suits slowly walk past rescue workers, their shoulders brushing as the camera glides by from behind.",
    90: "The space capsule begins to glow as it enters the upper atmosphere, warm air plasma streaming around the curved heat shield, the blue planet far below.",
    91: "Locked camera looking out a spaceship window. The small gold foil cube suspended entirely in space falls steadily DOWN towards the cloud layer, descending past the horizon towards the bottom of frame. A single red beacon fixed to the top of the drifting cube. Blue planet with white clouds, warm sunlight through real glass.",
    92: "A fine torsion balance in a spacecraft lab. Camera slides laterally past two suspended spheres, the smaller one gently swings a little closer to the massive one, reflections of window light move across the metal.",
    93: "In an air rail experiment, a red sled glides smoothly along the metal track. The camera tracks alongside at rail level, blue lights skimming along the polished surface.",
    94: "A steady amber stream swirls in a fine wake behind a small fixed round probe in a wind tunnel. Turbulence increases as the camera presses gently towards the glass.",
    95: "Two polished spheres between copper coils sway a tiny amount on threads, the center-to-center separation changes very slightly. The camera slides along a calibration bench.",
    96: "Precise close macro view of a spring mechanism in a wooden instrument case. Camera dollies slowly forward towards the central coil, filling the frame. The coiled spring trembles very slightly. The interior of the case fills the picture. Amber highlights glide across steel coils. Just the mechanism, empty laboratory.",
    97: "Slow cinematic dolly in towards a beautiful motionless antique precision instrument on a wooden table. A glass sphere in a copper frame, with a thin circular line painted on the glass. Background completely still, rich steady warm light, fixed and unchanging apparatus, steady exposure. Camera steadily moves closer to the glass.",
    98: "Close oblique tracking camera over a tank of water ripples, the wave crests passing steadily along the narrow experiment as the reflections of blue practical lights dance.",
    99: "Macro tracking over a laboratory scanning microscope. Rigid metal probes move a fraction closer together as the focus moves between two sharp metal tips, highlights on the polished metal.",
    104: "Macro cinematography. The camera slides sideways parallel to the front row of a large table of tiny compass needles. Short slender needles gently try to align with one another on their little polished pivots. A sea of gleaming red points filling the frame to every edge. A quiet, empty lab. No gestures.",
    105: "Several brass orbs on slim metal rods revolve slowly about a central sphere on a polished mechanical orrery, the camera gliding over the brass circles. Blue light reflected in gold.",
    106: "Extreme close-up on the antique speaker of a cockpit radio. Slow push in to fill the picture with the grille of the microphone, revealing the pattern of tiny perforations in the worn metal mesh. The small red indicator just glows steadily. A passenger out of focus at the far side turns her head subtly in the background.",
    108: "Tracking shot down an abandoned pressure corridor. The overhead utility lights blink out one after another and the warm lamp in the foreground dies, leaving a single red safety lamp.",
    109: "A little gold cube with glass optics and a steady ruby beacon drifts AWAY from the fixed open steel clamp. The floating golden cube travels gradually to the right and away into deep space, getting smaller with distance. Its foil wrinkles glint as it turns very slightly. Camera locked to the ship.",
    110: "A narrow bar of sunlight sweeps across the contacts of a gold satellite data recorder, the indicator slowly glowing amber, as the camera moves closer.",
    111: "A single small metallic beacon directly below a white hull falls further down and away, the beacon light blinking. Clouds of a blue planet rushing past far below. Tracking camera.",
    112: "Tracking past a pair of dark mechanical jet nozzles. They glow blue together and two identical beams of exhaust flare brightly from them.",
    113: "A low even sideways tracking movement past two identical rigid cylindrical scouts resting on their maintenance cradles. The glowing blue lights come on and reflect off the surrounding metal.",
    114: "The open heavy metal double sliding doors close. The left door slides right and the right door slides left, steadily and simultaneously until the two panels meet in the center and shut with a thud, cutting off the view of the distant dark blue planet outside. Orange light from the lamps on both sides illuminates the closing doors. Fixed locked camera, nobody.",
    115: "A pair of small cylindrical research probes fly to the left, tiny blue ion exhaust thrusters glowing, one small probe in the background moving out ahead of the closer one. Smooth tracking shot.",
    116: "Live action extreme closeup. The tired man looks down, closes his eyes for just an instant and then looks up nervously. Tiny facial expression change as he thinks. Every part of his face stays visible and still in soft light. Shallow depth of field. Static steady camera.",
    117: "Extreme closeup on the single red needle of a damp mechanical pressure gauge, trembling slightly at its low limit as the dial vibrates. A single tiny droplet runs down the glass.",
    118: "A tiny powerless scout ship drifting away into turbulent masses of golden vapor. A golden current swirls over the ship until it is almost completely lost from sight.",
    119: "A steady lateral camera passes a dark, unlit, empty engine bell. Wisps of amber mist drift past the cold mouth of the motionless engine. Copper radiator pipes catch a soft diffuse glow. Continuous gentle movement of the mist.",
    120: "Extreme close up. A latch on an orbital docking ring twitches as it tries to settle into its catch. A red indicator lamp dims and brightens. Tight handheld shot.",
    121: "A vintage black box recording is played back. The two brass tape spools spin quickly inside the scratched transparent case. The camera moves about an inch closer.",
    122: "Close on the worn grip of an unused control lever. The gloved hand in the distance withdraws away leaving the joystick untouched. A faint vibration in the mechanism.",
    123: "Close focus dolly shot. The lens slides very slowly to the right along the surface of a beautifully textured blue wooden wall, keeping the same three carved marks crisply in focus at all times. Warm diffuse light skims the worn blue paint. The toy spacecraft is stationary on the distant shelf in soft bokeh. An empty quiet room.",
    124: "A tired, dark haired pilot looks down at his pocket watch in his cockpit. He blinks, an old memory bringing the slightest smile to his face. Very slight camera movement.",
    125: "A small spacecraft with two flat solar panels drifts slightly off to one side. Green light ripples across the surface of the planet in the distance. Slow steady camera move.",
    126: "Looking through the window at a weary female scientist, her eyes widen and she blinks as the reflected green aurora moves across her eyes. The glow fades gently.",
    127: "A compass needle wobbles in the glass between two heavy coils. Natural light slides over polished copper, green reflections. The camera glides past.",
    128: "A rigid white satellite with a flat panel on each side drifts to the left, missing the center of the giant orbital station in the distance. Emerald lights ripple across the atmosphere far below.",
    129: "The camera skims smoothly over the tiny patterned segments of a solar panel. Green light ripples in reflection across a regular series of solar cells as part of a satellite turns slowly.",
    130: "A sideways travelling wave undulates down a flexible spring between mechanical drivers on an engineering bench. The camera moves from left to right along its coils, blue light catching the metal ridges.",
    131: "Very close listening portrait. The pilot with headphones listens in stillness, lips closed. His eyes very slightly widen in recognition, then he blinks, holding his breath. Gentle dolly in towards his eyes. No gestures. Locked gaze just off screen to the right. His head remains steady.",
    132: "In an intimate macro study of a silent woman's worried eyes, she watches intently, blinks and her eyes move slightly from side to side as she thinks. The camera moves closer a little. No other motion.",
    133: "Macro slide along the length of a dark laboratory optical table. A very slender objective comes into sharp focus, a dim purple point of light shining on transparent glass.",
    134: "The scientist in clear goggles leans forward at a real laboratory bench. Violet light moves across her glasses as she blinks and peers intently into the experiment.",
    135: "Macro push in toward a small single optical detector seen through a metal mounting ring. A restrained purple glint on the glass moves to the left. A slight focus shift.",
    136: "Move rapidly along the edge of an array of tiny turquoise glass lights as they dim one by one, fading into the dark. Light reflecting on the smooth edges, very shallow depth of field.",
    137: "A dark haired woman in an orange pressure suit looks down and blinks. Her expression brightens as a soft ripple of light moves across the glass indicators before her.",
    138: "Macro slide across a circuit board. Through a row of very small precision copper windings, tiny cyan points of light blink in sequence. Shifting light across the intricate details.",
    139: "An older evacuee in orange looks up hopefully. A cyan lamp in the old window in front of her glints in her eyes. She blinks as distant figures move slowly behind her.",
    140: "Rack focus from a turning brass pocket watch mechanism to two adults in spacesuits sitting together in the comforting glow of sunrise. They tip their heads together.",
    141: "The flight director watches daybreak. She closes her eyes for a moment and takes a deep breath. Her lips stay gently closed. Very slight smile, head tilting up a little, a quiet listening reaction. Soft golden light on her skin. Close and steady. Slightly out of focus, workers behind her continue with their routine.",
    142: "Wide cinematic landscape. A very slow dolly forward towards a motionless radio telescope atop a mountain. Warm clouds of morning mist roll smoothly between the peaks in the distance, just below the ridge. Natural amber light softly illuminating the solitary station as dawn breaks. Still dish silhouetted against the dawn.",
    143: "A pilot in his cockpit lets out a sigh, leans back and smiles, glancing at the stars in front of him as amber dust clears from outside the glass. Gentle camera movement.",
    144: "Tracking wide past a weathered rescue ship gliding low over blue clouds, an open mechanical gripper extending from the hull towards a tiny floating golden box. A red light winks in the approaching shadows.",
    145: "Macro close up of two knurled steel handles on an empty throttle console vibrating gently. Slow dolly to the right, camera alone moving in parallax across the textured handles, shifting the glint of golden light on the knurling. The distant blue horizon beyond the glass is softly out of focus. Empty cockpit.",
    147: "From behind a long line of adults wearing orange evacuation suits. They look up one by one as a single bright light glows far ahead. The line begins to advance slowly.",
    148: "The white conical capsule slices through the thin air above the clouds on Earth. Tracking shot as the heat shield glows orange at the leading edge. Wisps of plasma stream away to the left.",
    149: "A single small metal reentry capsule descends steadily toward green fields beneath three round fully inflated orange and white parachutes swaying as one. Gentle rain streams through golden sunlight.",
    150: "An older woman with grey hair in an orange spacesuit steps forward and looks up toward the sunlight, her face breaking into a relieved smile. More exhausted survivors file along behind her.",
    152: "Pulling the recovered object back into the cargo bay. The mechanical arm holds a rigid golden cube with a tiny flashing red lamp securely clamped in its closed metal jaws. The cube and the gripper move as one towards the camera. Gentle controlled motion, clouds slipping past far below.",
    153: "The two silver cylinders accelerate away from the camera in parallel and become tiny points in the distance with their blue jets as they both successfully pass beyond a bright curtain of green aurora. Both get much smaller as they recede rapidly together. The stars remain fixed. A locked wide view of space.",
    154: "Macro detail of the gripper making contact with the square gold box. The tip of the upper jaw rests firmly on the top of the box. The little red beacon flashes as the whole mechanism vibrates. Very shallow focus.",
    160: "The camera pans slowly a few inches closer to the black glass eye, steady in its steel bracket. A cool wash of light moves across the glass and the blue exhaust from a launch grows dimmer beyond the window.",
    161: "Locked close-up. Storm clouds ripple very slowly in the curved reflection as the darkened cockpit vibrates intensely for a moment. A few drops of moisture roll down the outer metal ring. Focus on the glass.",
    162: "Short dolly sideways past the worn red blast door, the camera eye firmly fixed to the steel assembly and the point of blue light glinting at its center. Glowing amber reflections from the control lights move over the bolts.",
    163: "Slow dolly shot of a museum exhibit inside a sealed glass case. A delicate gold watch is fixed to its solid stand beside a large dark lens with a dim blue pinpoint reflection. Only the small brass escapement inside the watch moves, ticking rhythmically. The camera arcs gently to the right. Constant, warm golden lighting, vacant room, quiet artifact seen alone.",
    164: "The gentle movement of the green aurora in an aircraft window and the shifting, slightly curved luminous reflection of it tracked over the glass of the dark blue lens. Slow steady glide.",
    165: "A slow track toward a slightly vibrating analog radio console, light alternating between the blue camera lens and an amber pilot lamp in the metal casing. The small toggle switches are stationary.",
    166: "A quiet, still glass prism on an optics bench. Focus pulls from the edge of the bevel to the stationary blue mechanical iris above it. Pinpoint dust specks float slowly through shafts of light.",
    167: "A slow steady camera move alongside a row of turquoise lamps, each slightly dimming in the foreground. Rack focus onto the blue optical sensor in the background. The small steel eye tips minutely, suspended above the console.",
    168: "A tiny beautiful moving reflection of the rising Earth in the glass of the navigation computer. A hint of golden sunlight glances across its blue optic as the camera slowly tracks right. Steady composition.",
    169: "A small white cube satellite with two dark rigid solar wings glides very gently to the right, approaching the docking ring at right. The gap between them narrows. Smooth constant tracking movement. The satellite is level, rigid and steady as wisps of green aurora play across an advancing blue horizon.",
    170: "Still quiet portrait. The woman with moist eyes smiles a little. She looks down shyly, a tender expression of enormous relief. Her mouth remains completely closed throughout. Slow blink and a tiny nod. Quiet moment listening, realistic shallow breathing. Fixed camera, soft violet light reflected off the glass equipment in the background.",
    171: "A quiet slow macro tracking shot past a completely locked steel piston engaged in a red orbital airlock in space. The solid hardware vibrates for an instant. The green lamp shines on the metal. Distant tiny drifting specks of ice against space.",
    156: "A tight three-quarter closeup of the listening pilot gazing slightly upwards. As he hears a female voice through his earpiece, a glint of tears just catches the light in his eyes. Blinking in disbelief, then a very faint, utterly relieved smile. Mouth closed. The camera floats in closer very slightly.",
    157: "The pocket watch remains motionless on the rim of the dashboard. Focus pulls from the watch to the weary pilot leaning over the controls behind it. The pilot takes a deep breath and slowly lowers his eyes. Silent, intimate, amber light.",
    158: "A natural reflection on the dark curved glass. The pilot peers into the lens with a worried, disappointed expression, blinks once and lowers his gaze. Tiny flecks of purple light fall on his cheek. A steady, very close optical view.",
    155: "The small golden cube with one blinking red light moves away to the right and into the distance. Its glint fades to darkness. The empty mechanical jaws remain open and out of focus on the left. Slow focus pull onto the empty gripper.",
    151: "A bank of three small vacuum tubes. The central lamp starts to glow bright amber and then the third lamp to its right also comes on. A very slight motion of the gears behind the three lamps.",
    107: "Extreme close up of an antique camera lens on the right of frame. Slow cinematic push in. The metal aperture blades rotate subtly together around a small blue point of light in the glass. Gentle blue reflection in the black lens. The left side stays in complete darkness. Machine alone.",
}

portraits = {
    153: "fleet",
    41: "align",
    53: "veer",
    169: "approach",
    88: "threshold",
    114: "passage",
    21: "headcount",
    97: "fieldtest",
    131: "reception",
    77: "heirloom",
    16: "rendezvous",
    172: "beforeflight",
    75: "keepsake",
    19: "listening",
    74: "homecoming",
    81: "formation",
    8: "arrival",
    69: "waiting",
    100: "captain",
    101: "control",
    102: "lena",
    103: "recovered",
}
action.update(
    {
        100: "In a steady locked-off medium closeup, this adult pilot gazes directly at the camera and listens in silence, breathing steadily. He blinks and his eyes narrow slightly. His head remains centered. Reflections slip past outside the window, faint amber lights in the background.",
        101: "Continous locked shot. In the middle of a busy situation room a female flight director is listening to instructions, looking straight at the camera, lips closed. She breathes and blinks. Head steady and centered. People at the sides move and turn at their desks behind her in soft focus, working in a hurry, glowing instrument panels.",
        102: "Steady camera, the astronaut with dark hair center frame looks directly at the camera with a single worried blink and takes a breath. She remains centered, lips shut. Evacuees behind her move in the corridor under dim red emergency lights. Subtle motion in the background.",
        103: "A woman in an orange flight suit aboard a rescue ship looks directly into the camera and listens intently with a faint smile of relief. Steady centered head, lips closed, she blinks naturally, warm light from the rising sun glints in her eyes. Distant figures move gently. Static camera.",
    }
)
# Each performed line has its own base motion, including a separate camera
# at the director's desk and on the personal recorder from before the alarm.
# These are the same cast and wardrobe. The desk, field light, weather
# and emergency lighting change as the crew make their way back.
camera_assignments = [
    # Elias             Mira at the briefing, then the decision  Lena
    ("captain", "control", "control-quiet", "lena"),
    ("captain-night", "control-late", "control", "lena-log"),
    ("captain", "control", "control-quiet", "lena-log"),
    ("captain-cloud", "control-late", "control", "lena-log"),
    ("captain-night", "control", "control-late", "lena-log"),
    ("captain", "control", "control-quiet", "lena-keepsake"),
    ("captain-night", "control-late", "control", "lena-log"),
    ("captain", "control-radio", "control-late", "lena"),
    ("captain-night", "control-late", "control-quiet", "lena"),
    ("captain-sun", "control", "control-quiet", "lena-signal"),
    ("captain-sun", "control-quiet", "control-dawn", "recovered"),
]

specifics = {
    "captain-cloud": "A worried pilot looks intently at the camera. A mysterious orange vapor streams past the window on the left of the image. Warm light filters onto his face through the shifting mist.",
    "lena-keepsake": "An engineer in orange looks softly into the camera, her eyes glistening. She blinks and tilts her head a little as a memory brings the hint of a nostalgic smile. The three lights and the clock behind her remain softly out of focus.",
    "control-radio": "A woman in black headphones sits in silence. The thin green line on the oscilloscope moves. She leans just slightly forward concentrating on a faint voice, then raises her eyes toward us.",
    "lena-signal": "The line of blue lamps along the wall is reflected in her eyes. She glances up toward the lens with a catch of her breath and the tiniest smile of relief. Figures in orange shift at their stations behind her.",
    "control-dawn": "A woman in a navy shirt is leaning in, watching us in complete silence. She takes a breath. Dust motes move in a shaft of sunlight. People behind her shift their weight and glance upward, deeply out of focus.",
}

for episode in range(11):
    for slot in (0, 1, 5, 6):
        from edit_list import performance

        code = int(performance(episode, slot)[0].split("-")[-1])
        name = camera_assignments[episode][(0, 1, 5, 6).index(slot)]
        if code in portraits:
            assert name == portraits[code]
            continue
        if slot == 0:
            acting = "The pilot watches us silently, calm measured breathing, his eyes glancing down then back to the camera. The sky moves beyond the cabin glass."
        elif slot == 6:
            acting = "The dark haired engineer keeps her face toward the camera. She listens intently in silence, shoulders gently rising and falling. Reflected lights move behind her."
        else:
            acting = "A woman in a navy work shirt watches us silently. Her eyes track us as engineers turn to their work, silhouettes moving in the space behind her. A slight glance to the side, then back to us."
        acting = specifics.get(name, acting)
        tone = [
            "Quiet confidence and curiosity.",
            "A trace of fear crosses the face.",
            "A questioning look, a slight lift of one eyebrow.",
            "The person takes a steady breath, amber reflected light.",
            "An intent, determined gaze.",
            "Quiet wistful expression. A memory.",
            "Gazing in astonishment, a little green reflected light.",
            "Listening with extraordinary intensity.",
            "Quiet concentration in soft, slightly violet light.",
            "A small glimmer of hope, eyes widening in recognition.",
            "A soft, very restrained closed-mouth smile of relief.",
        ][episode]
        portraits[code] = name
        action[code] = (
            "Steady centered medium closeup on locked camera. "
            + acting
            + " "
            + tone
            + " A natural blink. Mouth CLOSED, head steady, no speaking."
        )


action[216] = (
    "Fixed cinematic medium close-up. The engineer in a worn orange flight suit stares straight into the camera with a worried, urgent, slightly stern expression, a natural blink and a very slight tilt of her head. Her lips are pressed together in complete silence. A warm glint of light in the background, soft breathing."
)
action[246] = (
    "Steady camera. The woman engineer in orange tilts her head slightly as if to catch the sound of a distant click, one eyebrow lifting. Her lips stay pressed together and her gaze returns to the camera. Quiet tension. Soft breathing, a quick blink. Warm constant light in the cabin."
)


action[255] = (
    "A steady medium close up of the flight director in navy, her face always towards the camera as she listens in silence. Her eyes shift up a little towards a voice above the lens. One eyebrow lifts in thought. Her lips are closed. A quick blink. One silhouette moves quietly beyond the partition. Soft, constant light from the screens."
)


action[276] = (
    "Silence. The engineer in orange looks straight at the camera with quiet intensity, brow gathered in concentration. Her lips are sealed and her face stays centered as she breathes softly. One slow blink. The two people at the sides work methodically, seen in soft focus. Locked camera, soft steady red cabin light."
)
action[290] = (
    "Fixed cinematic portrait. The pilot is listening to important news. A small expression of joy in his eyes starts to turn to concern as he slightly raises his eyebrows and looks toward the lens. He blinks quietly and keeps his lips sealed. Blue clouds drift slowly past the window. Warm, even, steady sunlight."
)
action[305] = (
    "Very still close up. An intent flight director in a dark work shirt gazes directly at us. Her lips remain firmly pressed together. A natural blink and a tiny nod of reassurance, very subtle restrained emotion. The dimly visible team behind her stand up slowly, watching a monitor. Warm morning light in the room, steady exposure."
)


action[210] = (
    "Quiet still portrait. The seated man with the moustache listens in silence, staring at us intently with lips firmly pressed together. He raises his eyebrows a little and blinks naturally. The cabin window behind him shows a thin glimpse of moving clouds. Locked tripod, steady cabin light."
)
action[261] = (
    "Stationary frontal portrait, the flight director is listening very closely, dark brown eyes fixed steadily on the viewer, holding her lips shut in silence. Her face stays perfectly centered. Small nod, soft blink. A crew member in the background is working quietly, slow out of focus movement on the upper deck, gentle warm light."
)
action[266] = (
    "Close frontal portrait of the woman engineer in orange at the recording desk holding a long silent direct look into the lens. Her eyes are wide and attentive, she subtly lifts her chin, lips firmly closed. She breathes and barely moves her head. Warm amber light in the laboratory, silent and contemplative. Fixed camera."
)
action[275] = (
    "Cinematic locked-off portrait, the woman in navy stares into camera with her lips tightly closed, silent and thoughtful. A subtle compassionate expression in her eyes. A faint breeze moves the loose wisps of hair around her forehead. Behind her, a blurred technician works at a monitor. Constant soft lighting."
)


action[296] = (
    "Quiet, tired woman in an orange pressure suit looking into the lens intently. She remains absolutely silent, lips sealed and held together, a deep breath as her expression softens, a little moisture in the eyes. Calm. Subtle movement in the corridor behind. Constant glow of the lamps. Locked-off close-up."
)


action[280] = (
    "Portrait in a spaceship cabin. The man sits in silence and inhales, his lips sealed as he looks the viewer in the eye. He raises his eyebrows very slightly in surprise. Even unchanging light from the window at camera left. Earth drifts slowly past. Stationary camera."
)


action[285] = (
    "A very still portrait in a flight control center. The woman with black curly hair in a navy shirt looks straight at us with her lips pressed together, listening in silence. Her head remains centered. Her brows lower in concentration. A single blink. Very soft breathing. The camera is still. Steady soft light. A technician walks along the upper floor behind her."
)


def prompt(k):
    if k == -1:
        return negative
    return (
        action[k]
        + " Natural cinematic live action, restrained camera motion, filmed with a real lens, crisp photographic detail. One continuous shot."
    )


def modelpath(i):
    return str(folder / Path(models[i][2]).name)


def txt(k):
    tag = hashlib.sha256(prompt(k).encode()).hexdigest()[:10]
    return index / f"prompt-{k}-{tag}.safetensors"


def text(ids):
    ids = [k for k in [-1, *ids] if not txt(k).exists()]
    if not ids:
        return
    print("Loading text encoder", flush=True)
    clip = sd.load_clip([modelpath(1)], clip_type=sd.CLIPType.WAN)
    for k in ids:
        t = time.time()
        tokens = clip.tokenize(prompt(k))
        c = (
            clip.encode_from_tokens_scheduled(tokens, show_pbar=False)[0][0]
            .contiguous()
            .cpu()
        )
        assert torch.isfinite(c).all()
        utils.save_torch_file({"c": c}, str(txt(k)))
        print("encoded", k, c.shape, round(time.time() - t, 2), flush=True)
    mm.unload_all_models()


# Match the rescue cube and lens across both introduction and mission.
# Quadrants are numbered from the top left, in reading order.
retakes = {
    3: ("afterglow", 0),
    119: ("afterglow", 1),
    123: ("afterglow", 3),
    91: ("recovery", 0),
    109: ("recovery", 1),
    107: ("recovery", 2),
    145: ("recovery", 3),
}


def startframe(k, w, h):
    import subprocess

    if k in portraits:
        name = portraits[k]
        crop = ""
    else:
        name = (
            (
                ["archive", "unit", "exterior", "return"][k // 12]
                + "-"
                + str(k % 12 // 4)
            )
            if k < 48
            else f"pickup-{(k - 48) // 4 if k < 100 else (k - 52) // 4}"
        )
        name, quadrant = retakes.get(k, (name, k))
        crop = f"crop=trunc(iw/2)-18:trunc(ih/2)-16:{quadrant % 2}*trunc(iw/2)+9:{quadrant // 2 % 2}*trunc(ih/2)+8,"
    path = "film/cast/" + name + ".png"
    vf = (
        crop
        + f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h}"
    )
    b = subprocess.check_output(
        [
            os.environ.get("FFMPEG", "ffmpeg"),
            "-v",
            "error",
            "-i",
            path,
            "-vf",
            vf,
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ]
    )
    return (
        torch.from_numpy(np.frombuffer(b, np.uint8).copy().reshape(1, h, w, 3)).float()
        / 255
    )


class Flow(comfy.model_sampling.ModelSamplingDiscreteFlow, comfy.model_sampling.CONST):
    pass


class Camera:
    def __init__(self, strength, shift):
        self.vae = sd.VAE(sd=utils.load_torch_file(modelpath(2)))
        assert self.vae.latent_channels == 48
        base = sd.load_diffusion_model(modelpath(3))
        if strength:
            lora = utils.load_torch_file(modelpath(4))
            base, _ = sd.load_lora_for_models(base, None, lora, strength, 0)
            print("adapter layers", len(base.patches), flush=True)
            assert len(base.patches) > 35
        sampling = Flow(base.model.model_config)
        sampling.set_parameters(shift=shift, multiplier=1000)
        base.add_object_patch("model_sampling", sampling)
        self.base = base
        self.latent = comfy.latent_formats.Wan22()
        print("Camera ready", flush=True)

    def shoot(self, k, path, w, h, length, steps, cfg, seed, sampler):
        start = time.time()
        torch.manual_seed(seed)
        print("start", k, (w, h, length), steps, cfg, seed, flush=True)
        condition = lambda j: [[utils.load_torch_file(str(txt(j)))["c"], {}]]
        initial = self.vae.encode(startframe(k, w, h))
        latent = self.latent.process_out(
            torch.zeros([1, 48, 1 + (length - 1) // 4, h // 16, w // 16])
        )
        latent[:, :, :1] = initial.cpu()
        mask = torch.ones((1, 1, latent.size(2), h // 16, w // 16))
        mask[:, :, :1] = 0
        noise = sample.prepare_noise(latent, seed)
        print("encoded camera", k, time.time() - start, flush=True)
        data = sample.sample(
            self.base,
            noise,
            steps,
            cfg,
            sampler,
            "simple",
            condition(k),
            condition(-1),
            latent,
            denoise=1.0,
            noise_mask=mask,
            seed=seed,
            disable_pbar=True,
            callback=lambda num, *rest: print(
                "step", num + 1, round(time.time() - start, 1), flush=True
            ),
        )
        print("sampled", round(time.time() - start, 1), flush=True)
        mm.unload_all_models()
        mm.soft_empty_cache()
        # Decode the entire time axis together. Temporal tiles lose causal
        # state on the boundary, especially obvious on eyes and metalwork.
        tile_h = 34 if h <= 544 else (h // 16 + 8) // 2
        tile_w = 34 if w <= 960 else ((w // 16 + 16) + 2) // 3
        movie = self.vae.decode_tiled(
            data, tile_x=tile_h, tile_y=tile_w, overlap=8, tile_t=999, overlap_t=1
        ).reshape(-1, h, w, 3)
        assert len(movie) == length and torch.isfinite(movie).all()
        assert movie.std() > 0.017
        temp = path.with_suffix(".tmp.mp4")
        with av.open(str(temp), "w") as mux:
            s = mux.add_stream("libx264", rate=24)
            s.cctx.width = w
            s.cctx.height = h
            s.cctx.pix_fmt = "yuv444p"
            s.cctx.options = {"preset": "veryfast", "crf": "10", "threads": "3"}
            for idx, x in enumerate(movie):
                frame = av.VideoFrame.from_ndarray(
                    (x.clamp(0, 1) * 255 + 0.5).byte().cpu().numpy(), format="rgb24"
                )
                frame.pts = idx
                for p in s.encode(frame):
                    mux.mux(p)
            for p in s.encode():
                mux.mux(p)
        temp.replace(path)
        print("Finished", path.name, round(time.time() - start, 2), flush=True)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("ids", type=int, nargs="*")
    parser.add_argument("--text", action="store_true")
    parser.add_argument("--width", type=int, default=960)
    parser.add_argument("--height", type=int, default=544)
    parser.add_argument("--frames", type=int, default=81)
    parser.add_argument("--steps", type=int, default=6)
    parser.add_argument("--cfg", type=float, default=1.0)
    parser.add_argument("--shift", type=float, default=8.0)
    parser.add_argument("--strength", type=float, default=1.0)
    parser.add_argument("--seed", type=int, default=776658)
    parser.add_argument("--sampler", default="euler")
    parser.add_argument("--roll", default="first")
    args = parser.parse_args()
    shots = args.ids or sorted(action)
    with torch.inference_mode():
        text(shots)
        gc.collect()
        mm.soft_empty_cache()
        if not args.text:
            cam = Camera(args.strength, args.shift)
            for k in shots:
                path = index / f"{args.roll}-{k:03}.mp4"
                if not path.exists():
                    cam.shoot(
                        k,
                        path,
                        args.width,
                        args.height,
                        args.frames,
                        args.steps,
                        args.cfg,
                        args.seed + 67 * k,
                        args.sampler,
                    )
                    gc.collect()
                    mm.soft_empty_cache()
