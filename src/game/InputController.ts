export interface CombatInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  punchQueued: boolean;
  kickQueued: boolean;
  specialQueued: boolean;
}

class InputController {
  public state: CombatInputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    punchQueued: false,
    kickQueued: false,
    specialQueued: false,
  };

  public setDirection(dir: 'left' | 'right' | 'up' | 'down', active: boolean): void {
    this.state[dir] = active;
  }

  public triggerPunch(): void {
    this.state.punchQueued = true;
  }

  public triggerKick(): void {
    this.state.kickQueued = true;
  }

  public triggerSpecial(): void {
    this.state.specialQueued = true;
  }

  public consumeActions(): { punch: boolean; kick: boolean; special: boolean } {
    const res = {
      punch: this.state.punchQueued,
      kick: this.state.kickQueued,
      special: this.state.specialQueued,
    };
    this.state.punchQueued = false;
    this.state.kickQueued = false;
    this.state.specialQueued = false;
    return res;
  }

  public reset(): void {
    this.state = {
      left: false,
      right: false,
      up: false,
      down: false,
      punchQueued: false,
      kickQueued: false,
      specialQueued: false,
    };
  }
}

export const inputController = new InputController();
