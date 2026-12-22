import {profiles,steerAt,BURNOUT,TURNAROUND} from './tuning.mjs'
import {drivetrain,DRIVE_MODES} from '../drivetrain-ecvt.mjs'
import {brakes,BRAKES} from './brakes.mjs'
import { REFINED, CHASSIS, ackermann, createSteering, createPedals, createStability, tyreLimits, smooth } from './refined.mjs'
// jolt-vehicle.js - a drivable four-wheel vehicle on Jolt's VehicleConstraint +
// WheeledVehicleController (jolt-physics 1.0.0 wasm-compat), with the handling layer on top:
// smoothed + speed-sensitive steering, brake-then-reverse pedal logic, a hysteretic holding brake,
// a park pin that sleeps the body, per-wheel friction curves from a surface table (rewritten only
// when a wheel's surface key changes), e-CVT torque and four-channel ABS (their own pure modules),
// a cable handbrake on the rears, airborne extra gravity, water
// buoyancy/drag, an arcade top-speed drag, a fell-through net, flip/reset, and pose read-back with
// prev->current blending for a free-running render loop.
//
// Usage (see SKILL.md): const car = new WheeledVehicle(world, { spawn: { x, z }, heightAt });
//   world.step(dt, (h) => car.update(h, input, env));  car.applyPoseTo(group, wheelObjects, alpha);
// Conventions: +Z forward, +Y up, steer +1 = right. Wheel order FL, FR, RL, RR.

import * as THREE from '../three.module.min.js';

const DEG = Math.PI / 180;

// Per-surface multipliers on Jolt's default tyre curves. wet: share of `env.wetness` that applies.
// Jolt combines tyre and road friction as sqrt(a * b), so a factor of .5 here gives .7 grip.
export const SURFACES = {
  snow:       { long: 1.00, lat: 1.00, wet: 0.5 },  // the tuned baseline
  asphalt:    { long: 1.05, lat: 1.18, wet: 1.0 },
  wetAsphalt: { long: 0.55, lat: 0.62, wet: 0.0 }, // asphalt at full wetness, as a fixed class
  gravel:     { long: 0.46, lat: 0.56, wet: 0.5, soft: true },
  dirt:       { long: 0.52, lat: 0.62, wet: 0.5, soft: true },
  grass:      { long: 0.26, lat: 0.42, wet: 0.5, soft: true },
  ice:        { long: 0.045, lat: 0.09, wet: 0.0 },
  paving:     { long: 0.95, lat: 1.06, wet: 1.0 },
  packedSnow: { long: 0.20, lat: 0.28, wet: 0.0 },
};

export const VEHICLE_DEFAULTS = {
  spawn: { x: 0, z: 0 }, yaw: 0,
  heightAt: null,                 // (x, z) -> ground height; spawn, flip and the fell-through net
  // chassis: a box, its bottom lifted (clears slope breaks), COM dropped (anti-roll-over lever)
  halfExtents: [1.3, 0.65, 2.9],  // m
  bodyLift: 0.2,                  // m the collider's bottom sits above the visual underside
  comDrop: 0.45,                  // m below the box centre
  mass: 2000,                     // kg
  angularDamping: 0.5,
  maxPitchRoll: 60 * DEG,         // past this tilt the constraint stops driving
  // wheels: positions relative to the chassis centre
  wheelRadius: 0.49, wheelWidth: 0.28,
  halfTrack: 1.02, halfWheelbase: 1.65, mountY: 0.15,
  wheels: null,                   // [{ x, z, steer, handbrake }] (null = 4 from halfTrack/halfWheelbase)
  restHeight: 0.94,               // chassis centre above ground at rest (model offset, reset height)
  // suspension
  suspRest: 0.7,                  // m natural length mount -> wheel centre
  suspMinFrac: 0.40, suspMaxFrac: 1.25,
  suspFrequency: 1.0,             // Hz
  suspDamping: 0.95,              // ratio; near-critical
  antiRoll: 600,                  // N/m per bar (front, rear); undamped springs in Jolt
  castRadiusFrac: 0.5,            // collision tester sphere radius = wheelRadius * this
  // steering / brakes
  maxSteer: 34 * DEG,
  steerSmoothing: 0.12,           // per-step lerp of the steering input
  highSpeedSteer: 0.7,            // share of maxSteer left at top speed
  // Drive and brake torque come from drivetrain-ecvt.mjs and brakes.mjs.
  aeroDrag: .345,                 // N/(m/s)^2: half rho * Cd .25 * 2.25 m^2
  rollingResistance: .010,
  differentials: [[0, 1, 0.5], [2, 3, 0.5]], // [left, right, engine torque share] = 4WD
  // handling layer
  topSpeed: 38,                   // m/s: steering taper reference + arcade drag start
  topSpeedDrag: 2.0,              // 1/s bleed of speed over topSpeed (0 = off)
  reverseRearmSpeed: 0.3,         // m/s: brake pedal reverses only below this, after a release
  brakeToReverse: true,           // the brake pedal reverses once stopped (single-axis pedal)
  holdBrakeOn: 0.5, holdBrakeOff: 1.0, // m/s hysteresis of the automatic holding brake
  parkPinSpeed: 0.35, sleepSpeed: 0.05,
  airGravity: 1.9,                // gravity factor with all wheels off the ground
  wetLong: 0.58, wetLat: 0.50,    // grip lost at wetness 1 on a wet: 1 surface
  // water (env.waterLevelAt)
  waterFloatOffset: 0.45, waterBuoyancy: 14, waterDamping: 4, waterDrag: 3, waterDragK: 0.9, waterMaxLift: 22,
  fallThrough: 2,                 // m below heightAt = fell through a missing collider: re-seat
  spawnClearance: 0.15,           // m above suspRest + wheelRadius on reset/flip
  surfaces: SURFACES, defaultSurface: 'asphalt',
};

// Jolt's default tyre curves: longitudinal over slip ratio, lateral over slip angle (degrees).
const LONG_CURVE = [[0, 0], [0.06, 1.2], [0.2, 1.0]];
// Under the brake pedal the curve is the grip available and the solver spends only what it needs.
// The rising default curve would leave the wheel without grip for one 60 Hz tick after every ABS
// release and cost a third of the stopping power. Jolt also reads the slip after the brake torque
// has gone in, so a curve that falls would punish hard braking itself: `sliding` below does that
// from the slip really measured. Jolt takes the square root of these factors.
const BRAKE_CURVE = [[0, 1.12], [1, 1.12]];
// What a sliding tyre keeps, by slip 0..1. Locked on tarmac: 72% of the grip and hardly any steering.
// Loose ground piles up in front of the wheel, so there locking costs only the steering.
const SLIDE = { from: .2, long: .52, lat: .1, latFrom: .3, latTo: .9 };
const LAT_CURVE = [[0, 0], [3, 1.2], [20, 1.0]];

export class WheeledVehicle {
  constructor(world, options = {}) {
    const o = this.o = { ...VEHICLE_DEFAULTS, ...options, surfaces: { ...SURFACES, ...options.surfaces } };
    this.world = world;
    const { Jolt, bodyInterface } = world;
    this.Jolt = Jolt; this.bi = bodyInterface;
    this.wheelDefs = o.wheels ?? [
      { x: -o.halfTrack, z: o.halfWheelbase, steer: true, handbrake: false },
      { x: o.halfTrack, z: o.halfWheelbase, steer: true, handbrake: false },
      { x: -o.halfTrack, z: -o.halfWheelbase, steer: false, handbrake: true },
      { x: o.halfTrack, z: -o.halfWheelbase, steer: false, handbrake: true },
    ];
    const n = this.wheelDefs.length;
    this.towing = false;          // set by a hitch: the park pin then leaves vertical speed alone
    this.fwdSpeed = 0; this.airborne = false; this.inWater = false; this.braking = false; this.reversing = false;
    this.wheelContacts = this.wheelDefs.map(() => ({ x: 0, y: 0, z: 0, grounded: false, surface: null }));
    this._drive=0; this._steer = 0; this._steerAngle = 0; this._revArm = true;
    this.hsd = drivetrain({ mass: o.mass, wheelRadius: o.wheelRadius });
    this.brakes = brakes();
    this.absActive = this.brakes.absActive; this.brakeTemp = this.brakes.brakeTemp;
    this.slipRatio = new Array(n).fill(0); this.lockAmount = new Array(n).fill(0); this.sideSlip = new Array(n).fill(0);
    this._omega = new Array(n).fill(0); this._grounded = new Array(n).fill(false); this._extra = new Array(n).fill(0); this._braked = new Array(n).fill(false);
    // Broken corners: jam 0..1 seizes the wheel, lost leaves the bare hub on the road.
    this.wheelDamage = this.wheelDefs.map(() => ({ jam: 0, lost: false }));
    this.grip = new Array(n).fill(1); this._soft = new Array(n).fill(false); this._road = new Array(n).fill(false);
    this._traction = 1;
    // Diagnostics only. custom = a handling profile that replaces the selected one;
    // off = driver aids switched off on the test track. Both stay empty in normal play.
    this.custom = null; this.off = { assist: false, vsc: false, trc: false }; this.assistLevel = 'on'; this._want = [0, 0, 0, 0]; this.wheelSteer = [0, 0]; this.rubLong = [0, 0, 0, 0];
    this.assistAccel = 0; this.espTorque = 0; this.trcActive = false;
    this._holdBrake = false; this._wasAirborne = false;
    this._surfaceKey = new Array(n).fill(null);
    this._spin = new Array(n).fill(0); this._susp = new Array(n).fill(o.suspRest);
    this._prev = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), spin: new Array(n).fill(0), susp: new Array(n).fill(o.suspRest), steer: 0 };
    this._pos = new THREE.Vector3(); this._quat = new THREE.Quaternion(); this._fwd = new THREE.Vector3(0, 0, 1);
    this._tmp = new THREE.Vector3(); this._rq = new THREE.Quaternion(); this._rp = new THREE.Vector3(); this._bq = new THREE.Quaternion();
    this.renderFwd = new THREE.Vector3(0, 0, 1); // blended heading: a chase camera's yaw source
    this._imp = new Jolt.Vec3(0, 0, 0);
    // Chassis C (see refined.mjs). null = the car of Build 109/110, step for step.
    this.refined = null; this.comZ = 0;
    this.tyres = this.wheelDefs.map(() => ({ lag: 0, slip: 0, grip: 1, x: 1, y: 1, load: 0 }));
    this.bump = new Array(n).fill(0); // m, small road unevenness under each wheel (env.roughAt)
    this.loads = { rolling: 0, aero: 0, bearings: 0, grade: 0 }; // N along the car, for the telemetry

    const [hx, , hz] = o.halfExtents;
    const y0 = (o.heightAt ? o.heightAt(o.spawn.x, o.spawn.z) : 0) + this.#rideY();
    this.body = this.#withChassis(hx, hz, 0, shape => world.createDynamicShape(shape, {
      position: { x: o.spawn.x, y: y0, z: o.spawn.z }, rotation: yawQuat(o.yaw), mass: o.mass,
      friction: 0.8, restitution: 0.1, angularDamping: o.angularDamping, allowSleeping: false, activate: true,
    }));
    this.bodyId = this.body.GetID();
    // Road load is modelled below; Jolt's default damping would add 1.4 m/s^2 at 100 km/h.
    this.body.GetMotionProperties().SetLinearDamping(0);
    this.#createConstraint();
    this.#snapHistory();
  }

  #rideY() { return this.o.suspRest + this.o.wheelRadius + this.o.spawnClearance; }

  /** Box (hx, hz half extents centred at local z = zc), bottom lifted by bodyLift, COM dropped. */
  #withChassis(hx, hz, zc, install) {
    const { Jolt, o } = this;
    const half = new Jolt.Vec3(hx, o.halfExtents[1] - o.bodyLift / 2, hz);
    const center = new Jolt.Vec3(0, o.bodyLift / 2, zc);
    const rotation = Jolt.Quat.prototype.sIdentity();
    // Cancel the translated box's Z offset to preserve the original COM.
    const offset = new Jolt.Vec3(0, -o.comDrop, this.comZ - zc);
    const box = new Jolt.RotatedTranslatedShapeSettings(center, rotation, new Jolt.BoxShapeSettings(half));
    const settings = new Jolt.OffsetCenterOfMassShapeSettings(offset, box);
    const result = settings.Create();
    try {
      if (!result.IsValid()) throw new Error(result.GetError());
      const body = install(result.Get());
      this.box = { hx, hz, zc };
      return body;
    } finally {
      // The body retains the shape and settings own their nested settings.
      for (const value of [result, settings, offset, rotation, center, half]) Jolt.destroy(value);
    }
  }

  /** Refit the chassis box to another body shell (mass and inertia kept). */
  fitChassisBox(hx, zMin, zMax) {
    this.#withChassis(hx, (zMax - zMin) / 2, (zMax + zMin) / 2,
      shape => this.bi.SetShape(this.bodyId, shape, false, this.Jolt.EActivation_Activate));
  }

  // Keep the wheel wells full width. Local X points left in the Jolt rig.
  fitCabin(zMin, zMax, left, right) {
    const { Jolt, o } = this;
    const edge = 1.02, hx = o.halfExtents[0], hy = o.halfExtents[1] - o.bodyLift / 2;
    const shell = new Jolt.StaticCompoundShapeSettings();
    const identity = Jolt.Quat.prototype.sIdentity();
    const center = new Jolt.Vec3(), half = new Jolt.Vec3();
    let area = 0, mx = 0, mz = 0;
    function section(start, end, minX, maxX) {
      const x = (minX + maxX) / 2, z = (start + end) / 2;
      const weight = (maxX - minX) * (end - start);
      area += weight; mx += weight * x; mz += weight * z;
      center.Set(x, o.bodyLift / 2, z);
      half.Set((maxX - minX) / 2, hy, (end - start) / 2);
      shell.AddShape(center, identity, new Jolt.BoxShapeSettings(half), 0);
    }
    section(zMin, -edge, -hx, hx);
    section(-edge, edge, -hx + right, hx - left);
    section(edge, zMax, -hx, hx);
    // Undo the compound centroid shift without changing the suspension frame.
    const offset = new Jolt.Vec3(-mx / area, -o.comDrop, this.comZ - mz / area);
    const settings = new Jolt.OffsetCenterOfMassShapeSettings(offset, shell);
    const result = settings.Create();
    try {
      if (!result.IsValid()) throw new Error(result.GetError());
      this.bi.SetShape(this.bodyId, result.Get(), false, this.Jolt.EActivation_Activate);
    } finally {
      for (const value of [result, settings, offset, identity, center, half]) Jolt.destroy(value);
    }
  }

  #createConstraint() {
    const { Jolt, o } = this;
    const settings = new Jolt.VehicleConstraintSettings();
    settings.mMaxPitchRollAngle = o.maxPitchRoll;
    settings.mWheels.clear();
    for (const w of this.wheelDefs) {
      const s = new Jolt.WheelSettingsWV();
      s.mPosition = new Jolt.Vec3(w.x, o.mountY, w.z);
      s.mSuspensionDirection = new Jolt.Vec3(0, -1, 0);
      s.mSteeringAxis = new Jolt.Vec3(0, 1, 0);
      s.mWheelUp = new Jolt.Vec3(0, 1, 0);
      s.mWheelForward = new Jolt.Vec3(0, 0, 1);
      s.mRadius = o.wheelRadius; s.mWidth = o.wheelWidth;
      s.mSuspensionMinLength = o.suspRest * o.suspMinFrac;
      s.mSuspensionMaxLength = o.suspRest * o.suspMaxFrac;
      s.mSuspensionSpring.mFrequency = o.suspFrequency;
      s.mSuspensionSpring.mDamping = o.suspDamping;
      s.mMaxSteerAngle = w.steer ? o.maxSteer : 0;
      s.mMaxBrakeTorque = 0; // written every step by the ABS channels
      s.mMaxHandBrakeTorque = w.handbrake ? BRAKES.handbrake : 0;
      settings.mWheels.push_back(s);
    }
    const c = new Jolt.WheeledVehicleControllerSettings();
    // Jolt's own engine stays in neutral: a stepped gearbox cannot represent the power split.
    c.mTransmission.mMode = Jolt.ETransmissionMode_Manual;
    c.mDifferentials.clear();
    for (const [l, r, share] of o.differentials) {
      const d = new Jolt.VehicleDifferentialSettings();
      d.mLeftWheel = l; d.mRightWheel = r; d.mEngineTorqueRatio = share;
      c.mDifferentials.push_back(d);
    }
    settings.mController = c;
    settings.mAntiRollBars.clear();
    for (let i = 0; i + 1 < this.wheelDefs.length; i += 2) {
      const bar = new Jolt.VehicleAntiRollBar();
      bar.mLeftWheel = i; bar.mRightWheel = i + 1; bar.mStiffness = o.antiRoll;
      settings.mAntiRollBars.push_back(bar);
    }
    this.constraint = new Jolt.VehicleConstraint(this.body, settings);
    // Sphere, not cylinder (catches heightfield triangle edges) nor ray (no width for kerbs/rocks).
    this.constraint.SetVehicleCollisionTester(new Jolt.VehicleCollisionTesterCastSphere(this.world.layers.MOVING, o.wheelRadius * o.castRadiusFrac));
    this.world.physicsSystem.AddConstraint(this.constraint);
    this.stepListener = new Jolt.VehicleConstraintStepListener(this.constraint); // the solver steps the vehicle
    this.world.physicsSystem.AddStepListener(this.stepListener);
    this.controller = Jolt.castObject(this.constraint.GetController(), Jolt.WheeledVehicleController);
    this.controller.GetTransmission().Set(0, 0);
    this.wheels = this.wheelDefs.map((_, i) => {
      const wheel = Jolt.castObject(this.constraint.GetWheel(i), Jolt.WheelWV);
      return { wheel, settings: Jolt.castObject(wheel.GetSettings(), Jolt.WheelSettingsWV) };
    });
    this.driven = [...new Set(o.differentials.flatMap(d => d.slice(0, 2)))];
  }

  /** Friction fields are LinearCurves, not scalars (a number assignment silently does nothing):
   *  rebuild Jolt's default points with Y scaled. GetSettings() is the base class: cast it. */
  #setWheelFriction(jw, long, lat, curve = LONG_CURVE) {
    const ws = this.Jolt.castObject(jw.GetSettings(), this.Jolt.WheelSettingsWV);
    ws.mLongitudinalFriction.Clear(); for (const [x, y] of curve) ws.mLongitudinalFriction.AddPoint(x, y * long);
    ws.mLateralFriction.Clear(); for (const [x, y] of LAT_CURVE) ws.mLateralFriction.AddPoint(x, y * lat);
  }

  /** Chassis C on or off. Moves the wheels, the mass and the springs of the same body; follow it with a reset. */
  setRefined(on) {
    const { Jolt, o } = this, R = CHASSIS[on] || REFINED; // on: false, true (= C), or a letter
    if (!!on === !!this.refined) return;
    this.refined = on ? { p: R, steering: createSteering(R), pedals: createPedals(R), stability: createStability(R), slipIn: [0, 0, 0, 0] } : null;
    const at = i => i < 2 ? 0 : 1, level = o.suspRest * o.suspMaxFrac - 9.81 / (2 * Math.PI * o.suspFrequency) ** 2;
    this.comZ = on ? R.front * R.frontShare + R.rear * (1 - R.frontShare) : 0;
    this.#withChassis(this.box.hx, this.box.hz, this.box.zc, shape => { this.bi.SetShape(this.bodyId, shape, false, Jolt.EActivation_Activate); return this.body; });
    this.body.GetMotionProperties().SetAngularDamping(on ? R.angularDamping : o.angularDamping);
    this.wheelDefs.forEach((w, i) => {
      this.wheels[i].settings.mMaxSteerAngle = w.steer ? o.maxSteer : 0;
      const { settings: s } = this.wheels[i], a = at(i), side = i % 2 ? 1 : -1, spring = s.mSuspensionSpring;
      w.z = on ? (a ? R.rear : R.front) : (a ? -1 : 1) * o.halfWheelbase;
      w.x = side * (on ? (a ? R.trackRear : R.trackFront) / 2 : o.halfTrack);
      this._imp.Set(w.x, o.mountY, w.z); s.mPosition = this._imp;
      w.level = level; w.sag = o.mass * 9.81 * (a ? 1 - R.frontShare : R.frontShare) / 2 / R.spring[a];
      s.mSuspensionMinLength = on ? level - R.travel[0] : o.suspRest * o.suspMinFrac;
      s.mSuspensionMaxLength = on ? level + R.travel[1] : o.suspRest * o.suspMaxFrac;
      s.mSuspensionPreloadLength = on ? w.sag - R.travel[1] : 0;
      spring.mMode = on ? Jolt.ESpringMode_StiffnessAndDamping : Jolt.ESpringMode_FrequencyAndDamping;
      if (on) { spring.mStiffness = R.spring[a]; spring.mDamping = R.rebound[a]; }
      else { spring.mFrequency = o.suspFrequency; spring.mDamping = o.suspDamping; }
      s.mAngularDamping = on ? 0 : .2;
      this._surfaceKey[i] = null; this._susp[i] = level;
    });
    const bars = this.constraint.GetAntiRollBars();
    for (let i = 0; i < bars.size(); i++) bars.at(i).mStiffness = on ? 0 : o.antiRoll;
  }

  /** Spring, bump stop, separate bump and rebound damping, and a real anti-roll bar in N/m.
   *  Jolt solves the spring itself; everything else goes in as preload, so that the tyre load feels it. */
  #strut(i, dt, env, mx, mz) {
    const R = this.refined.p, a = i < 2 ? 0 : 1, w = this.wheelDefs[i], s = this.wheels[i].settings, k = R.spring[a];
    const L = this._susp[i], speed = (L - this._prev.susp[i]) / dt; // + = extending
    const j = i ^ 1, torn = this.wheelDamage[i].lost || this.wheelDamage[j].lost;
    const up = env.roughAt ? env.roughAt(mx, mz) : 0, lift = Math.max(-6, Math.min(6, (up - this.bump[i]) / dt));
    this.bump[i] = up;
    const damping = speed - lift > 0 ? R.rebound[a] : R.bump[a];
    const over = Math.max(0, w.level - L + up - R.stop.from);
    const bar = torn ? 0 : R.bar[a] * (this._susp[j] - this.bump[j] - L + up);
    // Digressive: a shock absorber blows off on a sharp edge instead of passing it on.
    s.mSuspensionSpring.mDamping = damping / (1 + Math.abs(speed - lift) * .8);
    s.mSuspensionPreloadLength = w.sag - R.travel[1] + up + (bar + R.stop.stiffness * over * over + Math.max(-1800, Math.min(2600, damping * lift))) / k;
  }

  /** The same small bumps under chassis A and B, through the springs they have. Flat road: nothing is written. */
  #ripple(i, dt, up) {
    if (!up && !this.bump[i]) return;
    const s = this.wheels[i].settings, spring = s.mSuspensionSpring, lift = Math.max(-1.5, Math.min(1.5, (up - this.bump[i]) / dt));
    this.bump[i] = up;
    s.mSuspensionPreloadLength = up + (up ? Math.max(-.05, Math.min(.05, lift * spring.mDamping / (Math.PI * spring.mFrequency))) : 0);
  }

  /** Both axes of one tyre from one friction budget. Jolt takes the square root of the numbers written here. */
  #tyre(i, dt, { jw, along, across, rim, name, wet, burn, cable, scale, tune }) {
    const { refined, wheels: { [i]: { settings } } } = this, R = refined.p, t = this.tyres[i], { jam, lost } = this.wheelDamage[i];
    const ground = R.ground[name] || R.ground.asphalt, load = jw.GetSuspensionLambda() * scale;
    t.load = load; t.roll = ground.roll;
    // W: what the solver's own forces burn in the contact patch (heard by tyre-voice.mjs).
    t.heat = (Math.abs(jw.GetLongitudinalLambda() * (rim - along)) + Math.abs(jw.GetLateralLambda() * across)) * scale;
    const mu = ground.grip * (tune.tyre ?? 1) * (name === 'asphalt' ? 1 - (1 - R.ground.wetAsphalt.grip) * wet : 1 - .12 * wet);
    this.grip[i] = Math.min(1, mu); this._soft[i] = !!ground.soft;
    tyreLimits(t, dt, { along, across, rim, load: Math.max(300, load), mu, soft: ground.soft, front: i < 2, cable, used: load > 50 ? Math.abs(jw.GetLongitudinalLambda()) * scale / load : 0, want: load > 50 ? this._want[i] / load : 0 }, R);
    let { x, y } = t;
    if (lost) x = y = .38;
    else if (jam > .8) { x *= .67; y *= .7; }
    else if (burn) { x = t.grip * Math.sqrt(burn); y *= Math.sqrt(burn); }
    x *= x; y *= y;
    const a = settings.mLongitudinalFriction, b = settings.mLateralFriction;
    a.Clear(); a.AddPoint(0, x); a.AddPoint(1, x); b.Clear(); b.AddPoint(0, y); b.AddPoint(1, y);
  }

  #readPose(pos, quat) {
    const p = this.body.GetPosition(), q = this.body.GetRotation();
    pos.set(p.GetX(), p.GetY(), p.GetZ()); quat.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
  }

  #snapHistory() {
    this.#readPose(this._prev.pos, this._prev.quat);
    this._pos.copy(this._prev.pos); this._quat.copy(this._prev.quat);
    for (let i = 0; i < this._spin.length; i++) { this._prev.spin[i] = this._spin[i]; this._prev.susp[i] = this._susp[i]; }
    this._prev.steer = this._steerAngle;
  }

  #impulse(x, y, z) { this._imp.Set(x, y, z); this.bi.AddImpulse(this.bodyId, this._imp); }

  /** Once per FIXED step, before the world steps. input: { throttle 0..1, brake 0..1, steer -1..1
   *  (+1 right), handbrake bool, reverse bool }. env: { surfaceAt(x, z) -> name, waterLevelAt(x, z)
   *  -> y | null, groundContact bool (collider under the vehicle exists), heightAt, wetness 0..1 }. */
  update(dt, input = {}, env = {}) {
    const { o, bi } = this;
    const heightAt = env.heightAt ?? o.heightAt;
    const handbrake = !!input.handbrake;
    const tune=this.custom || profiles[input.mode] || profiles.arcade;
    const demand=input.steer ?? 0;
    const rate=demand*this._steer<0 || Math.abs(demand)<Math.abs(this._steer) ? tune.release : tune.attack;
    const C = this.refined;
    if (!C) this._steer += (demand-this._steer)*(1-Math.exp(-dt*rate));

    this.#readPose(this._pos, this._quat);
    this._prev.pos.copy(this._pos); this._prev.quat.copy(this._quat);
    for (let i = 0; i < this._spin.length; i++) { this._prev.spin[i] = this._spin[i]; this._prev.susp[i] = this._susp[i]; }
    this._prev.steer = this._steerAngle;
    const { x: cx, y: cy, z: cz } = this._pos;
    this._fwd.set(0, 0, 1).applyQuaternion(this._quat);

    // No collider streamed under it yet: hold it on the analytic ground, keep horizontal motion.
    if (env.groundContact === false && heightAt) {
      const floor = heightAt(cx, cz) + this.#rideY();
      if (cy < floor) this.hold(floor);
    }
    // Fell through a missing collider: re-seat upright-as-is at ride height.
    if (heightAt && cy < heightAt(cx, cz) - o.fallThrough) {
      this.place({ x: cx, y: heightAt(cx, cz) + o.restHeight + 0.4, z: cz }, this._quat);
      return;
    }

    const lin = this.body.GetLinearVelocity();
    const lvx = lin.GetX(), lvy = lin.GetY(), lvz = lin.GetZ();
    const hSpeed = Math.hypot(lvx, lvz);
    const fwdSpeed = lvx * this._fwd.x + lvy * this._fwd.y + lvz * this._fwd.z;
    const m = o.mass;

    const lateral=lvx*this._fwd.z-lvz*this._fwd.x;
    let wheelInput;
    if (C) {
      const drift = fwdSpeed > 4 ? Math.atan2(-lateral, fwdSpeed) : 0; // + = sliding to the right of the nose
      this._steerAngle = C.steering.step(dt, demand, hSpeed, (this.grip[0] + this.grip[1]) / 2, drift);
      wheelInput = this._steerAngle / o.maxSteer; this._steer = demand;
    } else wheelInput=steerAt(hSpeed,this._steer,tune);
    if (!C) this._steerAngle=wheelInput*o.maxSteer;
    const wAngular = this.body.GetAngularVelocity(), yawRate = wAngular.GetY();
    const sinSteer = Math.sin(this._steerAngle), cosSteer = Math.cos(this._steerAngle), wheelSteer = this.wheelSteer;
    if (C?.p.ackermann) {
      ackermann(this._steerAngle, C.p.ackermann, C.p, wheelSteer);
      // One steering input for both wheels: the difference goes in as the travel of each.
      if (Math.abs(this._steerAngle) > 1e-4) for (let i = 0; i < 2; i++) this.wheels[i].settings.mMaxSteerAngle = o.maxSteer * wheelSteer[i] / this._steerAngle;
    } else wheelSteer[0] = wheelSteer[1] = this._steerAngle;
    // Water: buoyancy toward a float line, vertical damping, horizontal drag low enough to drive out.
    const waterY = env.waterLevelAt ? env.waterLevelAt(cx, cz) : null;
    this.inWater = waterY != null;
    if (this.inWater) {
      const submerged = waterY + o.waterFloatOffset - cy;
      if (submerged > 0) this.#impulse(0, Math.min(o.waterMaxLift, Math.max(0, submerged * o.waterBuoyancy - lvy * o.waterDamping)) * m * dt, 0);
      if (hSpeed > 0.01) {
        const k = -Math.min(hSpeed / dt, o.waterDrag + hSpeed * o.waterDragK) * m * dt / hSpeed;
        this.#impulse(lvx * k, 0, lvz * k);
      }
    }

    // Handbrake and throttle together at low speed: a burnout, without traction control.
    this.burnout = handbrake && (input.throttle ?? 0) > BURNOUT.throttle && !(input.brake > 0) && hSpeed < BURNOUT.speed;
    // Wheels: contact + suspension from the constraint (never a separate ground ray: its threshold
    // disagrees with Jolt's travel and flips the airborne state every step), surface friction.
    let anyContact = false;
    const wet = env.wetness ?? 0;
    for (let i = 0; i < this.wheelDefs.length; i++) {
      const w = this.wheelDefs[i];
      const mount = this._tmp.set(w.x, o.mountY, w.z).applyQuaternion(this._quat);
      const mx = cx + mount.x, mz = cz + mount.z;
      const jw = this.constraint.GetWheel(i);
      this._susp[i] = Math.max(0.05, jw.GetSuspensionLength());
      const name = env.surfaceAt ? env.surfaceAt(mx, mz) : o.defaultSurface;
      const surf = o.surfaces[name] ?? o.surfaces[o.defaultSurface];
      const wc = this.wheelContacts[i];
      wc.grounded = jw.HasContact(); wc.surface = name;
      if (wc.grounded) {
        anyContact = true;
        wc.x = mx; wc.z = mz; wc.y = heightAt ? heightAt(mx, mz) : cy + mount.y - this._susp[i] - o.wheelRadius;
      }
      // Velocity of the hub in the wheel's own frame (+side = the chassis lateral axis).
      const vLong = fwdSpeed - yawRate * w.x, vSide = lateral + yawRate * w.z;
      const own = w.steer && C?.p.ackermann, sn = own ? Math.sin(wheelSteer[i]) : sinSteer, cs = own ? Math.cos(wheelSteer[i]) : cosSteer;
      const along = w.steer ? vLong * cs - vSide * sn : vLong;
      const across = w.steer ? vSide * cs + vLong * sn : vSide;
      let omega = jw.GetAngularVelocity();
      // A brake stops a wheel but cannot turn it backwards (see #driveAndBrake).
      if (this._braked[i] && omega * fwdSpeed < 0) { omega = 0; this.wheels[i].wheel.SetAngularVelocity(0); }
      this._omega[i] = omega;
      this.sideSlip[i] = wc.grounded ? across : 0; // m/s, sideways speed of the contact patch
      const rim = omega * o.wheelRadius;
      this.rubLong[i] = wc.grounded ? rim - along : 0; // m/s, tread over road along the wheel: + = spinning, - = braking
      this._grounded[i] = wc.grounded;
      // Positive = braking slip, negative = wheelspin.
      this.slipRatio[i] = !wc.grounded || Math.max(Math.abs(along), Math.abs(rim)) < .5 ? 0
        : Math.max(-1, Math.min(1, (along - rim) * Math.sign(along || rim) / Math.max(Math.abs(along), Math.abs(rim))));
      const { jam, lost } = this.wheelDamage[i];
      this._road[i] = wc.grounded && !lost && jam < .05; // ABS and TRC ignore a broken wheel
      this.lockAmount[i] = wc.grounded && !lost && Math.abs(along) > .5 ? Math.max(0, this.slipRatio[i]) : 0;
      // A locked tyre has one friction force, opposite to its slide. Jolt solves the two axes
      // apart, so share it by slide direction: little side grip is left while it slides straight.
      const patch = Math.hypot(along, across);
      const locked = (handbrake && w.handbrake || jam > .8) && this.lockAmount[i] > .5 && patch > 1;
      const share = locked ? Math.round(10 * Math.min(1, Math.abs(across) / patch)) / 10 : -1;
      const wetB = Math.round(wet * surf.wet * 4) / 4; // quantised: friction rewrites stay rare
      const pedal = this.brakes.wheels[i].pressure > .02 && hSpeed > BRAKES.minSpeed;
      const burn = !this.burnout ? 0 : w.handbrake ? Math.round(50 * Math.min(BURNOUT.top, BURNOUT.rear + BURNOUT.rise * hSpeed)) / 50 : BURNOUT.front;
      // Tenths, so that the friction is rewritten only while a wheel is going in or out of a slide.
      const sliding = pedal && share < 0 ? Math.round(10 * this.lockAmount[i]) / 10 : 0;
      const key = input.mode + name + '|' + wetB + '|' + share + pedal + lost + burn + '/' + sliding;
      if (C) {
        this.#strut(i, dt, env, mx, mz);
        if (wc.grounded) this.#tyre(i, dt, { jw, along, across, rim, name, wet, burn, cable: handbrake && w.handbrake, scale: (env.substeps || 1) / dt, tune });
        else { const t = this.tyres[i]; t.lag *= .9; t.load = 0; }
        continue;
      }
      if (env.roughAt) this.#ripple(i, dt, env.roughAt(mx, mz));
      this.grip[i] = Math.min(1, Math.sqrt(surf.long * (1 - o.wetLong * wetB) / o.surfaces.asphalt.long));
      this._soft[i] = !!surf.soft;
      if (this._surfaceKey[i] !== key) {
        this._surfaceKey[i] = key;
        const lat = tune.grip * surf.lat * (1 - o.wetLat * wetB), long = tune.grip * surf.long * (1 - o.wetLong * wetB);
        if (lost) this.#setWheelFriction(jw, .14, .16); // bare metal slides
        else if (jam > .8) this.#setWheelFriction(jw, .45 * long, .5 * lat); // a seized tyre melts and drags
        else if (burn) this.#setWheelFriction(jw, long * burn, lat * burn);
        else if (share < 0) {
          const melt = surf.soft ? 0 : Math.max(0, (sliding - SLIDE.from) / (1 - SLIDE.from));
          const drift = Math.min(1, Math.max(0, (sliding - SLIDE.latFrom) / (SLIDE.latTo - SLIDE.latFrom)));
          const side = Math.max(1 + (SLIDE.lat - 1) * drift, patch > 1 ? Math.min(1, Math.abs(across) / patch) ** 2 : 0);
          this.#setWheelFriction(jw, long * (1 + (SLIDE.long - 1) * melt), lat * side, pedal ? BRAKE_CURVE : LONG_CURVE);
        }
        else this.#setWheelFriction(jw, long * Math.sqrt(1 - share * share), lat * Math.max(tune.slide, share));
      }
    }

    // Pedals -> driver input. Brake while rolling forward; a fresh press after stopping reverses.
    // Ignition off: pedals only brake.
    const ready = input.ready !== false;
    const brakeIn = input.brake ?? 0, cruising = ready && input.cruise != null && !(input.throttle > 0) && !brakeIn && !handbrake;
    const throttleIn = !ready ? 0 : cruising ? Math.max(.001, input.cruise) : input.throttle ?? 0;
    let throttle = 0, brake = 0;
    if (input.reverse && throttleIn > 0 && brakeIn === 0) {
      // Reverse selected: the throttle drives backwards, after braking out of forward motion.
      if (fwdSpeed > o.reverseRearmSpeed) brake = throttleIn; else throttle = -throttleIn;
      this._revArm = false;
    } else if (throttleIn > 0 && brakeIn === 0) {
      // Rolling backwards: stop on the calipers first. Regeneration alone would take seconds.
      if (fwdSpeed < -TURNAROUND.speed && anyContact) brake = TURNAROUND.pedal * Math.min(1, throttleIn / .6);
      else throttle = throttleIn;
      this._revArm = false;
    }
    else if (brakeIn > 0) {
      if (fwdSpeed > o.reverseRearmSpeed || !o.brakeToReverse) { brake = brakeIn; this._revArm = false; }
      else if (this._revArm && ready) throttle = -brakeIn;
      else brake = brakeIn;
    } else {
      this._revArm = true;
      // Holding brake with hysteresis (one threshold bang-bangs into a lurch).
      if (C) this._holdBrake = false;
      else if (!handbrake) {
        if (Math.abs(fwdSpeed) < o.holdBrakeOn) this._holdBrake = true;
        else if (Math.abs(fwdSpeed) > o.holdBrakeOff) this._holdBrake = false;
        if (this._holdBrake) brake = 1;
      } else this._holdBrake = false;
    }
    // Progressive pedal map: the first half of the travel already asks for most of the effort.
    // The drive mode caps what W alone can ask for and how fast it builds. Kickdown skips both.
    const pace=DRIVE_MODES[input.kick ? 'pwr' : input.drive] || DRIVE_MODES.pwr;
    let requested=throttle>0 ? (1-(1-throttle*tune.pedal)**2)*pace.limit : throttle;
    // Cruise control asks for its own share while the driver's foot is off the pedal.
    if (cruising) requested=input.cruise;
    const was=this._drive||0, follow=cruising ? 6 : throttle<0 ? 15 : requested>was ? pace.rise : pace.fall;
    this._drive = requested===0 && (throttle===0 || cruising) && was<=0 ? 0
      : requested===0 && !cruising ? 0 : was+(requested-was)*(1-Math.exp(-dt*follow));
    if (C) {
      const foot = C.pedals.step(dt, { throttle: Math.abs(throttle), brake, kick: !!input.kick, v: hSpeed, handbrake, pace: input.drive === 'eco' ? .7 : input.drive === 'pwr' ? C.p.launch?.pace || 1.5 : 1 });
      const P = C.p, full = pace.limit + (P.deep ? (1 - pace.limit) * smooth(hSpeed, ...P.deep) : 0), shape = input.kick ? foot.gas ** 1.15 : full * Math.min(1, foot.gas / .89) ** 1.3;
      requested = !ready ? 0 : cruising ? input.cruise : throttle < 0 ? -shape : shape;
      // D without a foot on the pedals: the car crawls, once it has been set rolling.
      if (foot.creep && fwdSpeed < -.05 && !throttle) foot.creep = false; // too steep to crawl: hold
      const crawl = ready && foot.creep && !throttle && !brake && !cruising && !handbrake && fwdSpeed > -.3
        ? Math.max(0, Math.min(P.creep.most, (P.creep.speed - fwdSpeed) * P.creep.gain)) : 0;
      if (crawl) requested = crawl;
      this.creeping = crawl > 0;
      this._drive = !requested ? 0 : cruising || crawl ? was + (requested - was) * (1 - Math.exp(-dt * 6)) : requested;
      brake = brake || foot.brake > .01 ? C.pedals.ask(hSpeed) : 0;
      // Standing with no foot on the pedals and nothing asked: the car holds itself.
      if (!brakeIn && !throttle && !crawl && !handbrake && !cruising && Math.abs(fwdSpeed) < .8 && !(ready && foot.creep)) {
        this._holdBrake = true; brake = Math.max(brake, hSpeed < .04 ? 1 : .09 + .1 * hSpeed + Math.abs(this._fwd.y));
      }
    }
    this.pedal = brakeIn > 0 || throttleIn > 0 ? brake : 0; // pressed by the driver, without the holding brake
    this.#driveAndBrake(dt, { brake, handbrake, tune, fwdSpeed, yawRate, wheelInput, ready });

    const airborne = !anyContact;
    if (airborne !== this._wasAirborne) { // only on change: jumps land sooner, grounded feel untouched
      this._wasAirborne = airborne;
      bi.SetGravityFactor(this.bodyId, airborne ? o.airGravity : 1);
    }
    const grounded = anyContact && !this.inWater;
    this.assistAccel = 0;
    if (grounded && !C && !handbrake && tune.assist && !this.off.assist && Math.abs(fwdSpeed)>4 && Math.abs(lateral)>.65 && Math.abs(this._fwd.y)<.38) {
      // Dissipate excess side slip without setting a heading or altering vertical momentum.
      const push=-Math.sign(lateral)*Math.min(3.2,(Math.abs(lateral)-.65)*tune.assist), k=push*dt*m;
      this.assistAccel=push; // m/s^2, read by the telemetry
      this.#impulse(k*this._fwd.z,0,-k*this._fwd.x);
    }
    if (C) {
      // Road load, each part on its own: tyres by the load they carry, air, bearings and seals.
      const f = this.loads, ease = Math.min(1, hSpeed / .4);
      f.rolling = 0; for (const t of this.tyres) f.rolling += t.load * (t.roll || 0) * (1 + (hSpeed / 45) ** 2);
      f.aero = o.aeroDrag * hSpeed * hSpeed; f.bearings = grounded ? 38 : 0; f.grade = m * 9.81 * this._fwd.y;
      if (hSpeed > .02) { const k = -(f.aero + (f.rolling + f.bearings) * ease) / hSpeed * dt; this.#impulse(lvx * k, 0, lvz * k); }
    } else if (hSpeed > 0.5) { // aerodynamic drag, plus rolling resistance on the ground
      const k = -(o.aeroDrag * hSpeed + (grounded ? o.rollingResistance * m * 9.81 / hSpeed : 0)) * dt;
      this.#impulse(lvx * k, 0, lvz * k);
    }
    // Arcade top speed: bleed the excess (the engine alone tops out at maxRPM / ratios).
    if (o.topSpeedDrag > 0 && grounded && Math.abs(fwdSpeed) > o.topSpeed) {
      const excess = Math.abs(fwdSpeed) - o.topSpeed, k = -Math.min(excess, excess * o.topSpeedDrag * dt) * m / hSpeed;
      this.#impulse(lvx * k, 0, lvz * k);
    }
    // Park pin: Jolt tyres go soft near zero speed (mm/s creep on grades). Zero horizontal speed,
    // keep a downward settle unless towing (then that clamp is a ratchet: the drawbar sinks it).
    const idle = throttleIn === 0 && brakeIn === 0;
    // A single zero crossing of vertical velocity can be mid-bounce.
    // Wait for sustained rest before freezing the suspension on an incline.
    const resting = grounded && idle && !handbrake && !input.steer && hSpeed < o.sleepSpeed && Math.abs(lvy) < o.sleepSpeed;
    this._restTime = resting ? Math.min(.35, (this._restTime || 0) + dt) : 0;
    if (grounded && idle && !(C && C.pedals.state.creep && ready) && hSpeed < (C ? .05 : o.parkPinSpeed) && Math.abs(fwdSpeed) < o.parkPinSpeed) {
      this._imp.Set(0, this.towing ? lvy : Math.min(0, lvy), 0);
      bi.SetLinearVelocity(this.bodyId, this._imp);
      if (this._restTime >= .35) bi.DeactivateBody(this.bodyId);
    }
    // Wake only while something asks it to move, or a parked vehicle never quiesces.
    if (throttle !== 0 || this._drive !== 0 && C || brakeIn > 0 || (input.steer ?? 0) !== 0 || handbrake || Math.abs(fwdSpeed) > o.sleepSpeed || airborne) bi.ActivateBody(this.bodyId);

    this.airborne = airborne;
    this.fwdSpeed = fwdSpeed;
    this.braking = (brake > 0 || handbrake) && fwdSpeed > 1 || throttleIn > 0 && brake > 0;
    this.reversing = throttle < 0 || fwdSpeed < -0.5;

    // Visual roll is the solver's own wheel speed, so lock-up, wheelspin and ABS pulses show.
    // Below 0.5 m/s the tyre solver chatters: settle towards the travel speed there.
    const calm = brake > 0 || handbrake ? 0 : Math.max(0, 1 - hSpeed / .5);
    for (let i = 0; i < this.wheelDefs.length; i++) {
      const w = this._omega[i];
      this._spin[i] += (this._grounded[i] ? w + (fwdSpeed / o.wheelRadius - w) * calm : w) * dt;
    }
  }

  /** Torque goes in as wheel spin, so the tyre solver decides how much of it reaches the road.
   *  Jolt's own brake drops nearly all tyre force on the tick where a wheel first locks, which
   *  ABS would hit several times a second. It is used below the ABS speed and for the handbrake,
   *  where it can hold a wheel at exactly zero. */
  #driveAndBrake(dt, { brake, handbrake, tune, fwdSpeed, yawRate, wheelInput, ready }) {
    const { o, brakes, slipRatio, _omega: omega, _grounded: grounded, _extra: extra } = this;
    const speed = Math.abs(fwdSpeed);
    const front = this.driven, absFront = front.some(i => this.absActive[i]), road = this._road;
    const pedal = front.reduce((sum, i) => sum + brakes.wheels[i].pressure * BRAKES.torque[i], 0);
    // ABS needs the calipers alone on a slipping axle: regeneration hands over.
    // Spinning wheels, not the road, set the shaft speed in a burnout.
    const free = !!this.refined?.p.over && !!this._drive;
    const rim = this.burnout || free ? front.reduce((sum, i) => sum + omega[i], 0) / front.length * o.wheelRadius : 0;
    // D: the motors turn with the wheels, so a wheel left to spin (TRC off) runs out of power and stops at their top speed.
    const away = free && !this.burnout && (rim - fwdSpeed) * this._drive > 1 ? rim - Math.sign(this._drive) : fwdSpeed;
    const hsd = this.hsd.step(dt, { speed: this.burnout ? Math.max(fwdSpeed, rim) : away, throttle: this._drive, brakeTorque: pedal,
      grade: this._fwd.y / Math.max(.3, Math.hypot(this._fwd.x, this._fwd.z)),
      regenAllowed: !absFront && !this.airborne, ready, coast: this.refined ? this.refined.p.coast : undefined, steady: !!this.refined, launch: this.refined?.p.launch });
    // ESP: brake the outer front wheel (local X points left, so 0 is the right one) once the car yaws more than its steering asks for.
    extra.fill(0);
    this.espActive = false; this.espTorque = 0;
    if (!this.refined && tune.esp && !this.off.vsc && !handbrake && speed > 6 && fwdSpeed > 0) {
      const wanted = -fwdSpeed * Math.tan(this._steerAngle) / (2 * o.halfWheelbase * (1 + fwdSpeed * fwdSpeed / 620));
      const excess = Math.abs(yawRate) - Math.abs(wanted) - .12;
      if (excess > 0) { this.espTorque = extra[yawRate > 0 ? 0 : 1] = Math.min(1100, excess * tune.esp); this.espActive = true; }
    }
    const C = this.refined;
    if (C) {
      const S = C.stability, mu = (this.grip[0] + this.grip[1] + this.grip[2] + this.grip[3]) / 4 * C.p.tyre.grip;
      const st = S.step(dt, { v: fwdSpeed, yaw: -yawRate, angle: this._steerAngle, mu, slip: slipRatio, grounded: road, drive: this._drive, handbrake,
        wheelbase: C.p.front - C.p.rear, force: this.assistLevel === 'soft' ? .45 : 1, vsc: !this.off.vsc && fwdSpeed > 0, trc: !this.off.trc && !this.burnout, yield: (tune.late ?? 1) * (this.assistLevel === 'soft' ? 2 : 1) });
      for (let i = 0; i < 4; i++) { extra[i] = st.torque[i] > 8 ? st.torque[i] : 0; this.espTorque = Math.max(this.espTorque, extra[i]); }
      this.espActive = st.vsc;
    }
    const list = brakes.step(dt, { pedal: brake, handbrake, regen: hsd.brakeShare, slip: slipRatio, omega, grounded: road, speed, extra, grip: this.grip, soft: this._soft, tyres: C && this.tyres, turning: !!C && !!C.stability.state.over, abs: C?.p.abs });
    // Traction control trims the request while the driven tyres run away from the road.
    const spin = front.reduce((most, i) => Math.max(most, road[i] ? -slipRatio[i] : 0), 0);
    this.trcActive = C ? C.stability.state.trc : speed > 1 && !this.burnout && !this.off.trc && spin > tune.spin;
    this._traction = Math.max(.12, Math.min(1, this._traction + dt * (this.trcActive ? -9 : 3)));
    if (C) this._traction = C.stability.state.cut;
    const share = hsd.wheelTorque * (this._drive ? this._traction : 1) / front.length;
    // N along the road that pedal and shaft ask of each tyre (chassis D: see tyreLimits).
    for (let i = 0; i < 4; i++) this._want[i] = (Math.max(list[i].torque, list[i].pressure * BRAKES.torque[i]) + (front.includes(i) ? Math.abs(share) : 0)) / o.wheelRadius;
    for (let i = 0; i < this.wheels.length; i++) {
      const { wheel, settings } = this.wheels[i];
      const { jam, lost } = this.wheelDamage[i], seized = lost ? 4000 : 3600 * jam * jam;
      const rolling = road[i] && speed >= BRAKES.minSpeed && list[i].torque > 0 && !(handbrake && this.wheelDefs[i].handbrake);
      this._braked[i] = rolling;
      settings.mMaxBrakeTorque = rolling ? 0 : Math.max(seized, list[i].torque);
      if (lost) { wheel.SetAngularVelocity(0); continue; }
      const torque = (front.includes(i) ? share : 0) - (rolling ? list[i].torque * Math.sign(fwdSpeed) : 0);
      if (!torque) continue;
      let next = omega[i] + torque * dt / settings.mInertia;
      // Regeneration can stop a wheel, never drive it backwards; a wheel in the air is governed.
      if (!this._drive && !rolling && next * omega[i] < 0) next = 0;
      if (!grounded[i]) next = Math.max(-40, Math.min(150, next));
      wheel.SetAngularVelocity(next);
    }
    // Handbrake burnout: tie both front wheels together, or the lighter one takes all the spin.
    if (this.burnout && front.length === 2 && front.every(i => road[i])) {
      const [a, b] = front.map(i => this.wheels[i].wheel), left = a.GetAngularVelocity(), right = b.GetAngularVelocity();
      const turned = Math.max(0, (Math.abs(this._steer) - BURNOUT.straight) / (1 - BURNOUT.straight));
      const tie = (right - left) / 2 * (BURNOUT.couple + (BURNOUT.coupleLock - BURNOUT.couple) * turned);
      a.SetAngularVelocity(left + tie); b.SetAngularVelocity(right - tie);
    }
    this.controller.SetDriverInput(this._drive, wheelInput, 1, handbrake ? 1 : 0);
  }

  get speed() { const v = this.body.GetLinearVelocity(); return Math.hypot(v.GetX(), v.GetZ()); }
  get speedKmh() { return this.speed * 3.6; }
  /** Current physics pose (not blended). */
  get pose() {
    this.#readPose(this._pos, this._quat);
    return { position: this._pos.clone(), quaternion: this._quat.clone(), yaw: Math.atan2(this._fwd.set(0, 0, 1).applyQuaternion(this._quat).x, this._fwd.z) };
  }

  /** Chassis-local transform for a model whose wheelbase is rawHalfWheelbase * 2 and whose axle
   *  midpoint sits at rawAxleMidZ: put the model under the posed object with these. */
  modelTransform(rawHalfWheelbase, rawAxleMidZ = 0) {
    const s = this.o.halfWheelbase / rawHalfWheelbase;
    return { scale: s, position: new THREE.Vector3(0, -this.o.restHeight, -rawAxleMidZ * s) };
  }

  /** Once per RENDER frame: object3D = blended chassis pose; wheels[i] (hub-centred, axle along
   *  x) at mount - suspension, steered and spun. alpha from world.step. */
  applyPoseTo(object3D, wheels = [], alpha = 1) {
    const p = this.body.GetPosition(), q = this.body.GetRotation();
    this._rp.set(p.GetX(), p.GetY(), p.GetZ()).lerpVectors(this._prev.pos, this._rp, alpha);
    this._bq.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
    this._rq.slerpQuaternions(this._prev.quat, this._bq, alpha); // destination must not be an input
    this.renderFwd.set(0, 0, 1).applyQuaternion(this._rq);
    if (object3D) { object3D.position.copy(this._rp); object3D.quaternion.copy(this._rq); }
    const lerp = (a, b) => a + (b - a) * alpha;
    const steer = lerp(this._prev.steer, this._steerAngle);
    for (let i = 0; i < wheels.length && i < this.wheelDefs.length; i++) {
      const w = this.wheelDefs[i], mesh = wheels[i];
      if (!mesh) continue;
      this._tmp.set(w.x, this.o.mountY - lerp(this._prev.susp[i], this._susp[i]), w.z).applyQuaternion(this._rq);
      mesh.position.copy(this._rp).add(this._tmp);
      mesh.quaternion.copy(this._rq);
      if (w.steer) mesh.rotateY(-steer); // +steer = right = toward -X
      mesh.rotateX(lerp(this._prev.spin[i], this._spin[i]));
    }
  }

  /** Stationary at a pose; position.y null = heightAt + ride height. */
  place(position, quaternion) {
    this._restTime = 0;
    const { Jolt, bi, o } = this;
    const y = position.y ?? ((o.heightAt ? o.heightAt(position.x, position.z) : 0) + this.#rideY());
    const p = new Jolt.RVec3(position.x, y, position.z), q = new Jolt.Quat(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    bi.SetPositionAndRotation(this.bodyId, p, q, Jolt.EActivation_Activate);
    this._imp.Set(0, 0, 0);
    bi.SetLinearVelocity(this.bodyId, this._imp); bi.SetAngularVelocity(this.bodyId, this._imp);
    Jolt.destroy(p); Jolt.destroy(q);
    this._drive=0; this._steer = 0; this._steerAngle = 0; this._traction = 1; this._revArm = true; this._holdBrake = false; this.pedal = 0;
    if (this.refined) { const { steering, pedals, stability } = this.refined; steering.reset(); pedals.reset(); stability.reset(); }
    for (const t of this.tyres) { t.lag = 0; t.load = 0; } this.bump.fill(0); this.creeping = false;
    this.hsd.reset(); this.brakes.reset(); this.slipRatio.fill(0); this.lockAmount.fill(0); this._braked.fill(false);
    this.#snapHistory(); // or the render blends across the teleport
  }

  /** Upright, stationary, facing yaw (0 = +Z). */
  reset(position, yaw = 0) { this.place({ x: position.x, y: position.y ?? null, z: position.z }, yawQuat(yaw)); }

  /** Upright where it is, heading kept, momentum killed. */
  flip() {
    this.#readPose(this._pos, this._quat);
    const f = this._fwd.set(0, 0, 1).applyQuaternion(this._quat);
    this.reset({ x: this._pos.x, z: this._pos.z }, Math.atan2(f.x, f.z));
  }

  /** Hold at height y with no downward motion (no collider under it yet); horizontal untouched. */
  hold(y) {
    const { Jolt, bi } = this;
    const pp = this.body.GetPosition(), p = new Jolt.RVec3(pp.GetX(), y, pp.GetZ());
    bi.SetPosition(this.bodyId, p, Jolt.EActivation_Activate); Jolt.destroy(p);
    const v = this.body.GetLinearVelocity();
    if (v.GetY() < 0) { this._imp.Set(v.GetX(), 0, v.GetZ()); bi.SetLinearVelocity(this.bodyId, this._imp); }
  }

  dispose() {
    const ps = this.world.physicsSystem;
    ps.RemoveStepListener(this.stepListener);
    ps.RemoveConstraint(this.constraint);
    this.world.removeBody(this.body);
    this.Jolt.destroy(this._imp);
    this.body = this.constraint = this.controller = null;
  }
}

function yawQuat(yaw) { return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }; }
