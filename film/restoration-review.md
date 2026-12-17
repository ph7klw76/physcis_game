# Last Light • picture and sound review

**Review target** [Director’s cut, 8a88a5e](https://github.com/ph7klw76/physcis_game/tree/8a88a5e/public/films). The times below refer to that version. All characters are fictional adults. This is an editorial and software review. No student participants or focus groups were recruited.

## What a player needs to see

An undergraduate should recognize the same equipment on both sides of an edit, understand what just failed without reading the grade, and still be able to read the variables and units. The camera is free to show an imagined incident. A screen marked as a simulated experiment must agree with the game's calculations. The quantitative panels retain diagrams and calibrated plots. Circular and square markers connect the two runs to their legends even in monochrome. The line grows continuously between the calculated positions. They share the score and the surrounding flight console with the narrative.

### Eleven films

| Film | Issue in the original, including useful inspection points | Revision |
| --- | --- | --- |
| Prologue | The evacuation at 1.6 s is followed by a long lens close-up. People stand still behind Lena and Mira around 12.5 and 31 s. The ship switches to a conspicuously different visual style late in the film. | Cut from the evacuating crew to free-floating hardware, then the source of the alarm. On the words “We lost her station”, cut to a home movie of the siblings. Carry three notes from the prologue into the last landing. |
| 01 • The long fall | The marker around 6 s and the satellite at recovery have different bodies. The dark computer view gives little sense of a falling object. | Follow the small gold cube with its red light from the cockpit through the approach. Keep the same cube across the capture cut. |
| 02 • At ignition | The glove around 8.5 s is ambiguous. The scouts around 18 and 60 s look like different kinds of vehicle. | Show the engine pair, common start and separation. Carry the two silver cylinders through the crossing. |
| 03 • The invisible tide | Bright cockpit highlights around 22 s and a simplified exterior around 55 s break continuity. | Use vapor through real-looking glass, a trembling reserve gauge and a low view along the engine. |
| 04 • The still point | A docking hook moves without a convincing moment of contact. Lena mentions a sound that is hard to hear. | Let the two clicks be audible in her pause. Show the catch, the gap and the final pin on the same mechanical axis. |
| 05 • A clock out of time | A second weight seems to appear around 59 s. The family memory has no image of its own. | Give the clock and the laboratory distinct roles. Show the three marks on the wall and the kept watch. Leave a gap for the three taps. |
| 06 • The sideways wind | The glowing track around 59 s can be read as measured trajectory data. | Follow the off-course scout by eye, then cut to the field apparatus. Reserve signed vectors and numbers for the experiment. |
| 07 • The scattered call | The listener around 9 s seems like a new character. The restored voice needs a clearer emotional payoff. | Mira closes her eyes to listen at Control. Cut to the receiver, the broken sound motif, and Elias listening aboard Dawn. |
| 08 • A thread through stone | The apparatus changes from red to violet. It is hard to tell which part is the receiver. | Keep the optics in one violet-lit space. The scientific display now includes the reflected wave and the phase of the transmitted wave. |
| 09 • Forty lights | A close-up of a hand around 14 s and the distant station near 58 s give no sense of the people in danger. | Follow one older passenger from the waiting line to the airlock. The spin display still identifies its forty sites as illustrative. |
| 10 • Bring them home | Lena is still in a red emergency compartment after her rescue. The final orbit has little connection with the opening transmission. | Relight the recovered scientist aboard Dawn. Pair her reunion with the watch, the ground receiver and the three-note reply. |

### Twenty possible consequences

The former ten hold clips used short simulated exteriors and frequently repeated a button or a pilot turning around. The successful clips often reused a shortened narrative shot. A student who silenced the sound could easily miss the difference between missions. Each row below covers two separate edits. Neither branch changes the grade.

| Crossing | Hold | Clear |
| --- | --- | --- |
| 01 | The marker floats beyond the empty gripper. The captain looks down. | The approaching jaws cut to contact, then the recovered cube comes into the bay. |
| 02 | One scout escapes the other's reach. A tight view of the pilot’s eyes follows the split. | The paired engines stay together through the boundary. |
| 03 | A nearly empty reservoir gives the pilot a reason to look down. | The ship emerges from the vapor, then the pilot exhales. The old tank cut at 2.4 s could suggest the opposite. |
| 04 | A misaligned latch and a worried observer. | The two collars meet. A separate close view confirms the catch. |
| 05 | An irregular clock and Elias staring down at the watch. | The third note resolves before Elias speaks. A mechanism replaces the extra weight visible near 1 s in the former version. |
| 06 | A scout slips past its mark. The captain watches from the port. | The scout and the receiver line up again. |
| 07 | An empty speaker and a listening scientist. | The signal is audible and Lena reacts on the far end. Avoid the earlier unsynchronized laugh around 2.5 s. |
| 08 | The receiver stays dark as the pilot studies his reflection in the glass. | A single violet pulse and one click precede the words “One flash”. Cut to the engineer as the ship hears the beacon. |
| 09 | The last two signal lamps go out in sequence. Behind a closed port, an older passenger watches for help. | The same passenger steps through the airlock. Seeing a familiar face replaces the crowd of raised arms. |
| 10 | Earth shifts out of reach. The pilot sees it reflected in the port. | Re-entry, parachutes, wet grass, two faces, a watch and a wide view of home. The raised arm that distorted around 3–5 s is out of the cut. |

## Timing and visual checks

In the earlier release, **1,599 of 18,082** adjacent frame pairs in the inspected sections (8.84%) looked like a momentary hold between two moving frames. That includes 1,476 in the eleven films and 122 in the successful endings. The unsuccessful endings accounted for only one such hold. Their main problem was the repetitive imagery. The eleven films also contained nine black frames apiece at internal transitions. The [original scan](continuity-before.json) preserves each file's digest and counts.

The [same test](continuity.py) decodes at the file's own frame rate. It compares an interior crop, avoiding the station label, the title belt and most edges. An interval with mean absolute brightness change below 0.12 on a 0–255 scale qualifies as an isolated hold if both neighboring intervals exceed 0.5. It omits the diagram chapters and edges for this measure. It checks for black frames throughout, allowing the final 18 frames of the opening and briefings to fade out. A nearly still expression can legitimately register as a hold. A moving image can still have quite visible errors.

### What a frame count would have missed

- In projections of the opening frames for 03, 05, 06, 07 and 10, the longer titles ran across the speaker's chin. The titles now use separate widths for close-ups and scenic shots. The light falls off behind the lettering while the rest of the image stays exposed. The name and mission cards clear shortly before the cut.
- Lena said she was turning off the lights in a corridor that remained lit. The relays now open in sequence, leaving only the red light on the door. The relay clicks come from different parts of the stereo field. The changes are timed to her line. The [screen check](check_cues.py) measures the changes in the compressed picture, including the three clock lamps, the pulse and the two passenger indicators.
- In the heat warning scene, the nozzle carried ice and the brightest cloud bank kept winking out. The replacement camera pair shows the same diffuse dust through the port and past the dark engine. The red sector of the reserve gauge is now on the low side.
- In the aborted approach the opening had a station between two enormous worlds and the next view had a dish over one red planet. The new angle shows the red and blue docking collars on the relay with that same dish and horizon. The hand leaves the control during Elias’s instruction to let go.
- A moving shape appeared on the bed below the three childhood scratches. The tighter angle holds on the marks and the toy ship. The close-up of the watch on the harness now shows its engraved lid still closed. Previously the lid and the fastening both changed during the cut.
- The camera pass also caught a wire that grew out of a gap in the beacon, a bright flash on a passenger and red streaks on the rotating station. Cutting away earlier and replacing isolated exposures removed those distractions without losing a word.
- Mira appeared to begin speaking while Elias was finishing his observation about the scouts. Her new close-up is a listening reaction. In the signal briefing, her headphones carry across the two camera positions.
- The speech renderer blurred the captain’s stubble and the director’s freckles. A finishing test on four speaking takes recovered part of the high-frequency detail. It left pixels inside the lip contours alone. Some softness remains around the mouth.
- The lips stayed partly open on the M sounds in “remember”. The same problem affected some Ps and Bs. We checked the close-ups against a spectrogram and marked 60 closures across 30 speaking shots. In the first trial, Mira’s lips met on “Meridian”, then sprang open. The second pass eases the expression into and out of each closure using the neighboring speech poses.
- The edge of the speaking region could cross an eyelid when Mira looked down or leave one corner of her mouth behind on a turn. Each shot now has its own boundary measured over the entire performance. The editor also rejected a take in which a hand crossed the cockpit lens and a brief blue flash during a blink at Control.
- A flash across the aurora outside the port lasted only one frame. Cutting later into the reaction kept the sky visible.
- In the receiver scene the shot of Lena had a white reflection just behind her ear. It appeared on exposure 53 and disappeared at 54. The edit interpolates through that instant from 52 and 54, with the audio cue and every later frame still in place. Reviewing the HD copy revealed two more momentary patches, pink above Lena’s shoulder and cyan at the edge of Elias’s hair. The cut excludes those four exposures as well.
- An arm appeared at the edge of the return landscape. A wider shot now leaves the audience alone with the two survivors.
- A large drop of water distorted the mechanism of the pocket watch. A new close-up shows a miniature reflection of the pair in the lid. The watch and the wide shot share the same weather and direction of light.
- Two more brief distractions turned up in the hold scenes. The cut in 03 leaves the pilot before an alarm lamp flares behind him. In 08, three frames with a stray edge under his chin are reconstructed from clean exposures on either side.
- The rain was changing brightness independently of the pilot’s face. The finishing pass meters the backlight through a region clear of both faces. In one exposure, the rain bent towards his shoulder in a single bright sheet. The cut reconstructs that instant and three more uneven exposures from their neighbors. The final composite adds drops at six distances, with a feathered boundary behind each performer.
- An amber patch at the edge of the last computer shot and a sudden cyan reflection on a mounting bracket showed up in successive three-frame inspections. A second pass looking at color revealed a dim pink reflection next to the dark detector in 08. That had no connection with a detection event. The edit leaves out those exposures and comes in a little later on Lena’s reaction.
- There was an extra trace in the circular beam apparatus and a hand briefly intruded across the aurora. The inset now looks along the coil axis. The operator shot for the barrier experiment leaves a fluctuating bright source just outside the right edge. We cut away before a red reflection appears to signal an extra count.
- In the listening close-up, the captain seemed to be holding a wire against his nose. Headphones give him and the flight director matching close-ups on either side of the call.
- The beacon was bright throughout the line “Why are they fading?” A wider angle made it look like several hundred lamps. The camera now follows the dimming cyan reflection on the rail, then shows five rows of eight. The [image test](../tests/test_optics.py) checks a displaced panel at three different exposures and deliberately adds and removes one lamp to see if the count changes.
- The green cockpit lights shifted to red and back in the middle of a sentence. Tracking the metal housing let the editor recover the two green lamps from a clean frame of the same take while retaining the actor’s movement.
- The remote detector glowed through a line describing one flash. Its pulse now uses the original glass reflection and one audible click. The unsuccessful result gives no detector click.
- During export, the audio track of the clock hold was 1,800 samples short when decoded at 24 kHz, despite the correct container duration. The mix ended in ambience, so this did not cut off a spoken word. The new export checks every decoded sample count against the edit clock. The same test pass showed that automatic leveling made the rain swell behind Lena at the very end. A constant gain after measurement keeps that ambience steady, with space for the final three notes.
- A dark object swept across the aurora and the final view of Earth had a solar reflection that disagreed with the position of the Sun. The cut now includes a time-lapse of the actual southern lights and a moving view over the clouds, both photographed from the ISS. The ground antenna shot was remade after white shapes appeared beneath the dish. An independent conversion of the orbital footage exposed a warm cast in the Earth view. Reading the capture’s BT.709 color tag explicitly brought all 236 decoded exposures into agreement with FFmpeg.
- The radio in 07 had an arbitrary pattern of flashes. The returning signal now lights its red lens and the surrounding enamel with each of the two fragments after “The channel is…” A speech measurement checks the two starts and stops against the decoded image. A brief white streak across the listening captain’s cheek also went out of the cut.
- A wire appeared above the gold cube in 01, and a hand intruded beside the watch in 05. We leave both shots before those moments.
- The spacecraft, docking gear and instruments in the story provide context. Read values from the calibrated lab or the explicitly marked simulated examples. The visible violet light represents the receiver’s response. The lab models the transmission probability.

### Limits

No actors were filmed. Two views in 06 and 10 use [orbital photography from NASA](README.md#orbital-photography). The other camera shots are synthetic and use high-frequency reconstruction from smaller moving source frames for HD delivery. The synthetic performances can retain softness around teeth and fast blinks. Fine mechanisms, cloth, background crew and reflections can drift between angles. Speech alignment and image comparisons are useful for finding a suspect cut. They cannot demonstrate a flawless performance or rule out every visual artifact. Viewer responses and learning gains still need testing with actual students.
