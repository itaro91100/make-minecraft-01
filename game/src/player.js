// The player's body and camera pose: a 0.62 × 1.78 box that walks, sprints, jumps, takes fall
// damage, burns in lava, starves slowly and regains stamina. Collision is resolved one axis at a
// time against the voxel grid, with a small automatic step up so single blocks don't stop you.
import { THREE } from './three.js';
import { BLOCK, BLOCKS, PLAYER } from './config.js';

const EPS = 0.001;
const HALF = PLAYER.width / 2;

export class Player {
  constructor(world) {
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.08;
    this.health = PLAYER.maxHealth;
    this.stamina = PLAYER.maxStamina;
    this.hunger = PLAYER.maxHunger;
    this.air = 0;
    this.onGround = false;
    this.inLava = false;
    this.sprinting = false;
    this.hurtTimer = 0;
    this.glideTimer = 0;
    this.dead = false;
    this.spawnPoint = new THREE.Vector3();
    if (world) this.spawn(world);
  }

  spawn(world, point) {
    const p = point ?? world.spawn;
    this.pos.set(p.x, p.y, p.z);
    this.vel.set(0, 0, 0);
    this.spawnPoint.set(p.x, p.y, p.z);
    this.health = PLAYER.maxHealth;
    this.stamina = PLAYER.maxStamina;
    this.hunger = PLAYER.maxHunger;
    this.dead = false;
  }

  get eye() {
    return new THREE.Vector3(this.pos.x, this.pos.y + PLAYER.eye, this.pos.z);
  }

  /** The unit vector the camera looks along. */
  look() {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  applyLook(dx, dy, sensitivity = 0.0022) {
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    const lim = Math.PI / 2 - 0.02;
    this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
  }

  collides(world, x, y, z) {
    const x0 = Math.floor(x - HALF);
    const x1 = Math.floor(x + HALF);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - EPS);
    const z0 = Math.floor(z - HALF);
    const z1 = Math.floor(z + HALF);
    for (let bx = x0; bx <= x1; bx += 1) {
      for (let by = y0; by <= y1; by += 1) {
        for (let bz = z0; bz <= z1; bz += 1) {
          if (BLOCKS[world.get(bx, by, bz)].solid) return true;
        }
      }
    }
    return false;
  }

  update(dt, intent, world) {
    if (this.dead) return;
    const wantSprint = intent.sprint && (intent.forward > 0.1 || intent.strafe !== 0) && this.stamina > 2;
    this.sprinting = wantSprint;
    const speed = wantSprint ? PLAYER.sprint : PLAYER.walk;
    const frozen = this.frozen ? 0.55 : 1;
    const dirX = Math.cos(this.yaw) * intent.strafe - Math.sin(this.yaw) * intent.forward;
    const dirZ = Math.sin(this.yaw) * intent.strafe + Math.cos(this.yaw) * intent.forward;
    const len = Math.hypot(dirX, dirZ) || 1;
    const accel = this.onGround ? 14 : 3.5;
    const targetVX = (dirX / len) * speed * frozen * (intent.strafe || intent.forward ? 1 : 0);
    const targetVZ = (dirZ / len) * speed * frozen * (intent.strafe || intent.forward ? 1 : 0);
    this.vel.x += (targetVX - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (targetVZ - this.vel.z) * Math.min(1, accel * dt);

    if (intent.jump) {
      if (this.onGround && this.stamina > 4) {
        this.vel.y = PLAYER.jump;
        this.onGround = false;
        this.stamina -= 4;
      } else if (this.glideTimer > 0 && this.vel.y < 0) {
        this.vel.y = Math.max(this.vel.y, -2.2);
      }
    }
    this.glideTimer = Math.max(0, this.glideTimer - dt);

    this.vel.y -= PLAYER.gravity * dt * (this.glideTimer > 0 ? 0.35 : 1);
    if (this.vel.y < -46) this.vel.y = -46;

    this.moveAxis(world, 'y', this.vel.y * dt);
    this.moveAxis(world, 'x', this.vel.x * dt);
    this.moveAxis(world, 'z', this.vel.z * dt);

    // Lava and fall state.
    const feetBlock = world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.1), Math.floor(this.pos.z));
    const headBlock = world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + PLAYER.eye), Math.floor(this.pos.z));
    this.inLava = BLOCKS[feetBlock].fluid || BLOCKS[headBlock].fluid;
    if (this.inLava) this.damage(9 * dt, 'lava');
    if (this.pos.y < -6) this.damage(999, 'void');

    // Stamina and hunger.
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - PLAYER.staminaDrain * dt);
    else this.stamina = Math.min(PLAYER.maxStamina, this.stamina + PLAYER.staminaRegen * dt);
    if (this.hunger > 0) this.hunger = Math.max(0, this.hunger - PLAYER.hungerDrain * dt);
    else this.damage(1.6 * dt, 'hunger');
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
  }

  moveAxis(world, axis, amount) {
    if (amount === 0) return;
    const before = this.pos[axis];
    const attempted = before + amount;
    this.pos[axis] = attempted;
    if (!this.collides(world, this.pos.x, this.pos.y, this.pos.z)) {
      if (axis === 'y') this.onGround = false;
      return;
    }
    this.pos[axis] = before;
    if (axis === 'y') {
      if (amount < 0) {
        this.onGround = true;
        // Snap feet to the top of the block the body tried to enter.
        this.pos.y = Math.floor(attempted) + 1 + EPS;
        if (this.vel.y < -17) this.damage(Math.min(40, (-this.vel.y - 17) * 4.5), 'fall');
      } else {
        this.pos.y = Math.floor(attempted + PLAYER.height) - PLAYER.height - EPS;
      }
      this.vel.y = 0;
      return;
    }
    // Try a one-block step up on the ground before giving up.
    if (this.onGround) {
      const raised = this.pos.clone();
      raised[axis] = attempted;
      raised.y += 1.02;
      if (!this.collides(world, raised.x, raised.y, raised.z)) {
        this.pos.copy(raised);
        return;
      }
    }
    this.vel[axis] = 0;
  }

  damage(amount, cause = 'hit') {
    if (this.dead) return;
    this.health = Math.max(0, this.health - amount);
    this.lastCause = cause;
    if (amount > 1) this.hurtTimer = PLAYER.hurtCooldown;
    if (this.health <= 0) this.dead = true;
  }

  heal(amount) {
    this.health = Math.min(PLAYER.maxHealth, this.health + amount);
  }

  /** True when the block at (x, y, z) would overlap the player's body. */
  overlapsBlock(x, y, z) {
    return (
      this.pos.x + HALF > x && this.pos.x - HALF < x + 1 &&
      this.pos.y + PLAYER.height > y && this.pos.y < y + 1 &&
      this.pos.z + HALF > z && this.pos.z - HALF < z + 1
    );
  }

  /** Distance from the eye to a point (used to decide what the camera faces). */
  distanceTo(x, y, z) {
    return this.eye.distanceTo(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5));
  }

  faceBlock(x, y, z) {
    const eye = this.eye;
    const dx = x + 0.5 - eye.x;
    const dy = y + 0.5 - eye.y;
    const dz = z + 0.5 - eye.z;
    return new THREE.Vector3(dx, dy, dz).normalize().dot(this.look()) > 0.55;
  }
}

export { BLOCK };
