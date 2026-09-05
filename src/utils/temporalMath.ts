/**
 * Dragon 9 Framework - Temporal Math & Geometry Engine
 * Implements the proprietary time and geometry ecosystem logic.
 */

export class TemporalMath {
  // Core Temporal Constants
  static readonly MINUTES_PER_HOUR = 54;
  // 1440 total daily minutes / 54 minutes = 26.666... hours per day
  static readonly HOURS_PER_DAY = 1440 / TemporalMath.MINUTES_PER_HOUR; 
  static readonly APEX_RESET_MINUTES = 18;
  static readonly FLUID_CONSTANT_DEG = 27;

  /**
   * Converts a standard Date object into the Dragon 9 temporal format.
   * Maps standard 1440-minute Earth days into 54-minute D9 hours.
   */
  static getDragon9Time(date: Date = new Date()) {
    const earthHours = date.getHours();
    const earthMinutes = date.getMinutes();
    const earthSeconds = date.getSeconds();
    
    // Total minutes elapsed in the current 24-hour day
    const totalMinutesElapsed = earthHours * 60 + earthMinutes + (earthSeconds / 60);

    // Calculate D9 specific time units
    const d9Hour = Math.floor(totalMinutesElapsed / this.MINUTES_PER_HOUR);
    const d9Minute = Math.floor(totalMinutesElapsed % this.MINUTES_PER_HOUR);
    
    // Calculate precise fractional seconds
    const d9Second = Math.floor((totalMinutesElapsed % 1) * 60);

    return {
      d9Hour,
      d9Minute,
      d9Second,
      totalMinutesElapsed,
      formatted: `${d9Hour.toString().padStart(2, '0')}:${d9Minute.toString().padStart(2, '0')}:${d9Second.toString().padStart(2, '0')}`
    };
  }

  /**
   * Determines if the current temporal state is within an 18-minute Apex reset period.
   * By default logic, we define the Apex reset as the final 18 minutes of a 54-minute hour cycle.
   */
  static isApexResetPeriod(date: Date = new Date()): boolean {
    const { d9Minute } = this.getDragon9Time(date);
    // The reset period occurs from minute 36 to 53 (an 18-minute span)
    const resetStartMinute = this.MINUTES_PER_HOUR - this.APEX_RESET_MINUTES;
    return d9Minute >= resetStartMinute;
  }

  /**
   * Applies the 27° fluid constant to a given geometric angle or trajectory.
   * Useful for D9Enigma 3D portal orientations and UI rotations.
   * 
   * @param currentAngleDegrees The base angle in degrees
   * @returns Adjusted angle bounded to a 360-degree circle
   */
  static applyFluidConstant(currentAngleDegrees: number): number {
    return (currentAngleDegrees + this.FLUID_CONSTANT_DEG) % 360;
  }

  /**
   * Calculates a geometric vector adjusted by the Fluid Constant.
   * 
   * @param baseDegrees Standard angle in degrees
   * @returns The radians mapping used for WebGL/Three.js calculations
   */
  static getFluidRadians(baseDegrees: number): number {
    const adjustedDegrees = this.applyFluidConstant(baseDegrees);
    return adjustedDegrees * (Math.PI / 180);
  }
}
