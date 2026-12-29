// Keep the playback clock and camera path intact when the device cannot
// present 24 frames per second. Only the live canvas changes resolution.
// Require sustained headroom before increasing it, to avoid pulses in detail.
export class PreviewScale {
  private last?: number
  private slow = 0
  private fast = 0
  private level = 0

  sample(playing: boolean, now: number) {
    if (!playing || this.last === undefined) {
      this.slow = this.fast = 0
      this.last = playing ? now : undefined
    } else {
      const interval = now - this.last
      this.last = now
      this.slow = interval > 44 ? this.slow + 1 : Math.max(0, this.slow - 2)
      this.fast = interval < 23 ? this.fast + 1 : Math.max(0, this.fast - 4)
      if (this.slow >= 6 || this.fast >= 60) {
        this.level = Math.max(0, Math.min(2, this.level + (this.slow >= 6 ? 1 : -1)))
        this.slow = this.fast = 0
      }
    }
    return playing ? 0.8 ** this.level : 1
  }
}
