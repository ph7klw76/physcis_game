"""Independent standard-library physical reference. Parameters come from the seeded TS generator."""
import cmath
import json
import math
import sys


def duffing(amplitude, mass, linear, cubic, step=0.0005):
    """Integrate the initial value problem to the first zero crossing."""
    def acc(x):
        return -(linear * x + cubic * x**3) / mass

    x, v = amplitude, 0
    for j in range(30000):
        a = acc(x)
        x2 = x + v * step / 2 + a * step**2 / 8
        v2 = v + a * step / 2
        a2 = acc(x2)
        new = x + v2 * step
        if new <= 0:
            return 4 * step * (j + x / (x - new))
        x, v = new, v + a2 * step
    raise ArithmeticError("No zero crossing")


def scattering(width, energy, height):
    # Propagate an outgoing unit amplitude backwards across the slab.
    k = math.sqrt(energy)
    q = cmath.sqrt(energy - height)
    f = (1 + k/q) / 2 * cmath.exp(-1j*q*width)
    g = (1 - k/q) / 2 * cmath.exp(1j*q*width)
    incoming = (f + g + q/k*(f-g)) / 2
    reflected = f + g - incoming
    R = abs(reflected / incoming)**2
    T = abs(1 / incoming)**2
    assert abs(R + T - 1) < 1e-12
    return T


def equilibrium(T, h, J):
    # Golden-section minimization on the positive branch.
    def free(m):
        p = (1 + m) / 2
        entropy = sum(-v * math.log(v) for v in [p, 1-p] if v)
        return -J * m*m/2 - h*m - T*entropy
    left, right = 0, 1
    for _ in range(68):
        a, b = (2*left+right)/3, (left+2*right)/3
        if free(a) > free(b):
            left = a
        else:
            right = b
    return (left+right)/2


def oracle(i, params, x, z):
    a, b, c = params
    def derivative(f):
        h = 1e-5
        return (f(x+h)-f(x-h))/(2*h)
    if i == 0:
        p = 1.25+1.55*b
        return derivative(lambda r: -(6+6*a)*z*r**(1-p)/(p-1))
    if i == 1:
        return z/derivative(lambda v: (1+a)*(v+(.04+.08*b)*v**3/3))
    if i == 2:
        n = 2.2+1.4*b
        return derivative(lambda v: (.18+.4*a)*z*v**n/n)
    if i == 3:
        return -derivative(lambda r: (12+6*a)*z/(3*r**3)-(3+2*b)/r)
    if i == 4:
        return duffing(x, z, 2+3*a, .6+2*b)
    if i == 5:
        velocity = (x, 0, 0)
        field = (0, 0, .5+b)
        return z*(1+2*a+velocity[2]*field[0]-velocity[0]*field[2])
    if i == 6:
        # Spatial central differences on a Fourier mode of the elastic guide.
        h = 0.0005
        eigen = 4 * (math.sin(x*h/2)/h)**2
        return math.sqrt(z*eigen+(.15+.65*a)*eigen**2)
    if i == 7:
        return scattering(x, z, 3+1.5*a)
    if i == 8:
        return equilibrium(x, z, 1.3+1.2*a)
    if i == 9:
        n = 1.45+.95*b
        gravity = derivative(lambda r: -(7+6*a)*r**(1-n)/(n-1))
        return (gravity+(.45+c)*z)/(1+(.04+.09*b)*z*z)
    raise ValueError(i)


print(json.dumps([oracle(*case) for case in json.load(sys.stdin)]))
