// What a simulation needs of a design (F-034-T01): the sim_inputs read tool. Every number comes back in SI units
// (metres, kilograms, radians, seconds), z up; what the design does not say comes back under `missing`, never filled
// in. A printed part's mass is its model's volume times the density of its material; a bought row's is its massG.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { parseJoints, splitPartRef, type Bom, type Joint, type Role, type Vec3 } from './schemas.ts';
import { checkInput, checkText, load, readJson, SLUG, ToolError, VERSION_ID } from './store.ts';

// Densities in kg/m³ of what a part is printed in; a material not listed has no mass until somebody adds it.
export const DENSITY_KG_M3: Record<string, number> = {
  pla: 1240,
  petg: 1270,
  abs: 1050,
  asa: 1070,
  tpu: 1210,
  nylon: 1140,
  pa12: 1010,
};

/** The names a joint may give: a printed row's part id, a bought row's model. */
export function partNames(bom: Bom): Set<string> {
  return new Set(bom.rows.map((row) => (row.kind === 'printed' ? splitPartRef(row.part).id : row.model)));
}

type Body = {
  name: string;
  kind: 'printed' | 'bought';
  qty: number;
  role?: Role;
  massKg?: number;
  massSource?: 'model volume × material density' | 'row';
  // The body's centre of mass in its own frame, and its place in the robot.
  centreOfMassM?: Vec3;
  inertiaKgM2?: { xx: number; yy: number; zz: number; xy: number; xz: number; yz: number };
  mountM?: Vec3;
};
type SimJoint = {
  id: string;
  parent: string;
  child: string;
  axis: Vec3;
  positionM: Vec3;
  limitsRad: { min: number; max: number };
  maxSpeedRadS: number;
  maxForceNm: number;
};
export type SimInputs = {
  blueprint: string;
  version: string;
  units: string;
  bodies: Body[];
  joints: SimJoint[];
  missing: string[];
};

const metres = (v: Vec3): Vec3 => [v[0] / 1000, v[1] / 1000, v[2] / 1000];
const radians = (degrees: number) => (degrees * Math.PI) / 180;

const jointOf = (joint: Joint): SimJoint => ({
  id: joint.id,
  parent: joint.parent,
  child: joint.child,
  axis: joint.axis,
  positionM: metres(joint.positionMm),
  limitsRad: { min: radians(joint.limitsDeg.min), max: radians(joint.limitsDeg.max) },
  maxSpeedRadS: radians(joint.maxSpeedDegS),
  maxForceNm: joint.maxForceNm,
});

export function simInputs(root: string, input: unknown): SimInputs {
  const args = checkInput(input, ['blueprint', 'version']);
  const { blueprint, bom, parts, version } = load(
    root,
    checkText(args, 'blueprint', SLUG),
    checkText(args, 'version', VERSION_ID),
  );
  const missing: string[] = [];
  const bodies = bom.rows.map((row): Body => {
    if (row.kind === 'bought') {
      const body: Body = { name: row.model, kind: 'bought', qty: row.qty };
      if (row.role) body.role = row.role;
      if (row.massG !== undefined) Object.assign(body, { massKg: row.massG / 1000, massSource: 'row' });
      else missing.push(`${row.model}: no massG`);
      if (row.mountMm) body.mountM = metres(row.mountMm);
      else missing.push(`${row.model}: no mountMm`);
      return body;
    }
    const { id, revision } = splitPartRef(row.part);
    const rev = parts.get(id)?.revisions[revision - 1];
    if (!rev) throw new ToolError(`part ${row.part} is not in the parts library`);
    const body: Body = { name: id, kind: 'printed', qty: row.qty };
    if (row.role) body.role = row.role;
    const solid = rev.model?.massProperties;
    const density = rev.material ? DENSITY_KG_M3[rev.material.toLowerCase()] : undefined;
    if (!solid) missing.push(`${id}@${revision}: no massProperties (its model has not been run for them)`);
    if (!rev.material) missing.push(`${id}@${revision}: no material`);
    else if (density === undefined) missing.push(`${id}@${revision}: no density known for material "${rev.material}"`);
    if (solid) body.centreOfMassM = metres(solid.centerOfMassMm);
    if (solid && density !== undefined) {
      // mm³ to m³ is 1e-9; mm⁵ to m⁵ is 1e-15.
      body.massKg = solid.volumeMm3 * 1e-9 * density;
      body.massSource = 'model volume × material density';
      body.inertiaKgM2 = Object.fromEntries(
        Object.entries(solid.inertiaMm5).map(([key, value]) => [key, value * 1e-15 * density]),
      ) as NonNullable<Body['inertiaKgM2']>;
    }
    if (row.mountMm) body.mountM = metres(row.mountMm);
    else missing.push(`${id}: no mountMm`);
    return body;
  });
  const file = join(root, 'blueprints', blueprint.id, `v${version}`, 'joints.json');
  let joints: SimJoint[] = [];
  if (existsSync(file)) joints = readJson(file, parseJoints).joints.map(jointOf);
  else missing.push('joints.json: the version has no joints');
  return {
    blueprint: blueprint.id,
    version,
    units: 'SI: metres, kilograms, radians, seconds; z up, x forward, y left',
    bodies,
    joints,
    missing,
  };
}
