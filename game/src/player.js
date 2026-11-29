// The first-person body: an AABB that walks, sprints, jumps, swims, falls, gets hurt and
// looks around. It also supplies the voxel raycast used for mining and placing.

import { PLAYER, BLOCK, BLOCKS } from './config.js';
import { clamp } from './rng.js';

const EPS = 1e-4;

export class Player {
  constructor() {
    this.pos = { x: 64, y: 30, z: 64 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.health = PLAYER.maxHealth;
    this.stamina = PLAYER.maxStamina;
    this.hunger = PLAYER.maxHunger;
    this.onGround = false;
    this.inWater = false;
    this.inLava = false;
    this.hurtTimer = 0;
    this.bob = 0;
    this.fallFrom = null;
    this.gravityDir = 1;
    this.gliding = 0;
    this.sprinting = false;
    this.lastDamage = 0;
  }

  /** Put the player at a safe spot, facing the camp altar. */
  spawnAt(x, y, z, yaw = Math.PI) {
    this.pos = { x, y, z };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = yaw;
    this.pitch = -0.12;
    this.health = PLAYER.maxHealth;
    this.stamina = PLAYER.maxStamina;
    this.fallFrom = null;
    this.gravityDir = 1;
  }

  get eyeY() {
    return this.pos.y + PLAYER.eye;
  }

  /** The camera-space look direction (unit vector). */
  forward() {
    const cp = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cp,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cp,
    };
  }

  /** The horizontal forward vector, for dashing. */
  heading() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  /** Does the body's AABB at this position overlap a solid block? */
  collides(world, x = this.pos.x, y = this.pos.y, z = this.pos.z) {
    const w = PLAYER.width / 2;
    const minX = Math.floor(x - w);
    const maxX = Math.floor(x + w);
    const minY = Math.floor(y + EPS);
    const maxY = Math.floor(y + PLAYER.height - EPS);
    const minZ = Math.floor(z - w);
    const maxZ = Math.floor(z + w);
    for (let by = minY; by <= maxY; by += 1) {
      for (let bz = minZ; bz <= maxZ; bz += 1) {
        for (let bx = minX; bx <= maxX; bx += 1) {
          if (world.solid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Move on one axis in small steps, stopping against the first wall. */
  moveAxis(world, axis, amount) {
    if (amount === 0) return;
    let remaining = Math.abs(amount);
    while (remaining > 0) {
      const delta = Math.sign(amount) * Math.min(remaining, 0.2);
      this.pos[axis] += delta;
      if (this.collides(world)) {
        this.pos[axis] -= delta;
        if (axis === 'y') {
          if (Math.sign(delta) === -this.gravityDir) this.landed();
          this.vel.y = 0;
        } else {
          this.vel[axis] = 0;
        }
        return;
      }
      remaining -= Math.min(remaining, 0.2);
    }
  }

  /** Is there ground just under (or over, when flipped) the feet? */
  grounded(world) {
    return this.collides(world, this.pos.x, this.pos.y - 0.07 * this.gravityDir, this.pos.z);
  }

  /** Called when the body first touches ground after a fall. */
  landed() {
    if (this.fallFrom !== null) {
      const drop = Math.abs(this.fallFrom - this.pos.y);
      if (drop > 4.2) {
        this.damage(Math.round((drop - 4) * 7), 'a long fall');
      }
      this.fallFrom = null;
    }
    this.vel.y = 0;
  }

  /** Advance one frame. env carries gravity, freeze, tide and speed modifiers. */
  update(dt, input, world, env = {}) {
    const look = input.consumeLook();
    if (look) {
      this.yaw -= look.x * 0.0022;
      this.pitch = clamp(this.pitch - look.y * 0.0022, -1.45, 1.45);
    }
    if (env.frozen) {
      this.vel.x *= 0.8;
      this.vel.z *= 0.8;
      this.vel.y = 0;
      this.onGround = true;
      return;
    }
    this.gravityDir = env.gravityDir ?? 1;
    const below = world.get(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.05 * this.gravityDir), Math.floor(this.pos.z));
    const atBody = world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.8), Math.floor(this.pos.z));
    this.inWater = below === BLOCK.WATER || atBody === BLOCK.WATER || (env.tide ?? -Infinity) > this.pos.y + 0.5;
    this.inLava = below === BLOCK.LAVA || world.lava(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.2), Math.floor(this.pos.z));

    const forward = input.axis('forward');
    const strafe = input.axis('strafe');
    this.sprinting = input.down('ShiftLeft') && this.stamina > 2 && forward > 0;
    let speed = (this.sprinting ? PLAYER.sprint : PLAYER.walk) * (env.speedScale ?? 1);
    if (this.inWater) speed *= 0.62;
    if (this.hunger < 12) speed *= 0.8;
    if (this.gliding > 0) speed *= 1.25;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wishX = (-sin * forward + cos * strafe) * speed;
    const wishZ = (-cos * forward - sin * strafe) * speed;
    const accel = this.onGround ? 18 : 9;
    this.vel.x += (wishX - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wishZ - this.vel.z) * Math.min(1, accel * dt);

    const jump = input.down('Space');
    if (this.inWater) {
      this.vel.y += ((jump ? 4.4 : -2.4) - this.vel.y) * Math.min(1, 6 * dt);
      this.gliding = 0;
    } else if (this.gliding > 0) {
      this.gliding -= dt;
      this.vel.y += (-2.2 - this.vel.y) * Math.min(1, 4 * dt);
    } else {
      this.vel.y -= PLAYER.gravity * dt * this.gravityDir;
      if (jump && this.onGround) {
        this.vel.y = PLAYER.jump * this.gravityDir;
        this.onGround = false;
      }
    }
    if (this.gravityDir < 0 && this.vel.y > 0) this.vel.y = Math.min(this.vel.y, 8);

    const wasOnGround = this.onGround;
    this.onGround = false;
    this.moveAxis(world, 'x', this.vel.x * dt);
    this.moveAxis(world, 'z', this.vel.z * dt);
    this.moveAxis(world, 'y', this.vel.y * dt);
    this.onGround = this.grounded(world);
    if (!wasOnGround && this.onGround) this.landed();
    if (!this.onGround && this.fallFrom === null) this.fallFrom = this.pos.y;
    if (this.onGround && this.vel.y === 0) this.fallFrom = this.fallFrom ?? this.pos.y;

    // Stamina, hunger, damage and a little regen.
    if (this.sprinting && (Math.abs(this.vel.x) + Math.abs(this.vel.z) > 1)) {
      this.stamina = Math.max(0, this.stamina - PLAYER.staminaDrain * dt);
    } else {
      this.stamina = Math.min(PLAYER.maxStamina, this.stamina + PLAYER.staminaRegen * dt);
    }
    this.hunger = Math.max(0, this.hunger - PLAYER.hungerDrain * dt * (this.sprinting ? 2.2 : 1));
    if (this.inLava) this.damage(16 * dt, 'chaos lava');
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.onGround && this.hunger > 60) this.health = Math.min(PLAYER.maxHealth, this.health + 1.5 * dt);
    this.bob += dt * (Math.abs(this.vel.x) + Math.abs(this.vel.z)) * 1.7;
  }

  /** Apply damage with a short invulnerability window. Returns true if it hurt. */
  damage(amount, source = 'chaos') {
    if (amount <= 0 || this.hurtTimer > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.hurtTimer = PLAYER.hurtCooldown;
    this.lastDamage = { amount, source };
    return true;
  }

  heal(amount) {
    this.health = Math.min(PLAYER.maxHealth, this.health + amount);
  }

  /** Voxel raycast along the view: the first block and the face it was hit from. */
  raycast(world, reach = PLAYER.reach) {
    const dir = this.forward();
    const eye = { x: this.pos.x, y: this.eyeY, z: this.pos.z };
    const step = 0.045;
    let last = { x: Math.floor(eye.x), y: Math.floor(eye.y), z: Math.floor(eye.z) };
    for (let t = 0; t <= reach; t += step) {
      const x = Math.floor(eye.x + dir.x * t);
      const y = Math.floor(eye.y + dir.y * t);
      const z = Math.floor(eye.z + dir.z * t);
      if (x === last.x && y === last.y && z === last.z) continue;
      const id = world.get(x, y, z);
      if (id !== BLOCK.AIR && BLOCKS[id].solid) {
        return { x, y, z, nx: last.x, ny: last.y, nz: last.z, id };
      }
      last = { x, y, z };
    }
    return null;
  }

  /** Where a block would be placed: adjacent to the hit face. */
  placeSpot(world, hit) {
    if (!hit) return null;
    const x = hit.x + (hit.nx - hit.x);
    const y = hit.y + (hit.ny - hit.y);
    const z = hit.z + (hit.nz - hit.z);
    if (x < 0 || y < 0 || z < 0) return null;
    const id = world.get(x, y, z);
    if (id !== BLOCK.AIR && !BLOCKS[id].fluid) return null;
    return { x, y, z };
  }
}
