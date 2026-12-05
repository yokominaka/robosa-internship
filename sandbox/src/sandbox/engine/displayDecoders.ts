/**
 * Robosa 2D Arduino Sandbox — Hardware Display Protocol Decoders
 *
 * Implements:
 *  - `Hd44780LcdController`: Full 16x2 character LCD state machine supporting
 *    PCF8574 I2C backpacks (`LiquidCrystal_I2C`) and 4-bit parallel (`LiquidCrystal`).
 *  - `Tm1637ClockDecoder`: Bit-banged 2-wire TM1637 decoder (`CLK` + `DIO`) for
 *    4-digit 7-segment clock displays (`TM1637Display`).
 */

export interface LcdDisplaySnapshot {
  text: string;
  backlight: boolean;
  cursor: boolean;
  blink: boolean;
  cursorX: number;
  cursorY: number;
}

export class Hd44780LcdController {
  private readonly ddram = new Uint8Array(128).fill(0x20);
  private addr = 0;
  private is4Bit = false;
  private awaitingLowNibble = false;
  private highNibble = 0;
  private prevEnable = false;
  private displayOn = true;
  private cursorOn = false;
  private blinkOn = false;
  private backlight = true;

  /**
   * Feeds one byte written to a PCF8574 I2C backpack (`P0=RS, P1=RW, P2=E, P3=BL, P4..P7=D4..D7`).
   */
  public writeI2cBackpackByte(byte: number): void {
    this.backlight = Boolean(byte & 0x08);
    const rs = Boolean(byte & 0x01);
    const rw = Boolean(byte & 0x02);
    const enable = Boolean(byte & 0x04);
    const nibble = (byte >> 4) & 0x0f;

    // Latch nibble on falling edge of Enable (E: 1 -> 0)
    if (this.prevEnable && !enable && !rw) {
      this.process4BitNibble(rs, nibble);
    }
    this.prevEnable = enable;
  }

  /**
   * Feeds a direct 4-bit parallel strobe (`RS`, `E`, `D4..D7`).
   */
  public writeParallelState(rs: boolean, enable: boolean, d4to7Nibble: number): void {
    if (this.prevEnable && !enable) {
      this.process4BitNibble(rs, d4to7Nibble & 0x0f);
    }
    this.prevEnable = enable;
  }

  private process4BitNibble(rs: boolean, nibble: number): void {
    // Initialization sequence: 0x02 with RS=0 switches HD44780 into 4-bit mode
    if (!this.is4Bit) {
      if (!rs && nibble === 0x02) {
        this.is4Bit = true;
        this.awaitingLowNibble = false;
      }
      return;
    }

    if (!this.awaitingLowNibble) {
      this.highNibble = nibble;
      this.awaitingLowNibble = true;
      return;
    }

    this.awaitingLowNibble = false;
    const fullByte = ((this.highNibble & 0x0f) << 4) | (nibble & 0x0f);
    this.executeByte(rs, fullByte);
  }

  public executeByte(rs: boolean, value: number): void {
    if (rs) {
      this.ddram[this.addr & 0x7f] = value & 0xff;
      this.addr = (this.addr + 1) & 0x7f;
      return;
    }

    if (value === 0x01) {
      // Clear Display
      this.ddram.fill(0x20);
      this.addr = 0;
    } else if ((value & 0xfe) === 0x02) {
      // Return Home
      this.addr = 0;
    } else if ((value & 0xf8) === 0x08) {
      // Display On/Off Control
      this.displayOn = Boolean(value & 0x04);
      this.cursorOn = Boolean(value & 0x02);
      this.blinkOn = Boolean(value & 0x01);
    } else if ((value & 0xe0) === 0x20) {
      // Function Set
      this.is4Bit = (value & 0x10) === 0;
    } else if ((value & 0x80) !== 0) {
      // Set DDRAM Address (row 0 = 0x00..0x0F, row 1 = 0x40..0x4F)
      this.addr = value & 0x7f;
    }
  }

  public getSnapshot(): LcdDisplaySnapshot {
    let text = '';
    if (!this.displayOn) {
      text = ' '.repeat(32);
    } else {
      for (let i = 0; i < 16; i++) {
        text += String.fromCharCode(this.ddram[i] || 0x20);
      }
      for (let i = 0; i < 16; i++) {
        text += String.fromCharCode(this.ddram[0x40 + i] || 0x20);
      }
    }

    const cursorY = this.addr >= 0x40 ? 1 : 0;
    const cursorX = Math.min(15, this.addr >= 0x40 ? this.addr - 0x40 : this.addr);

    return {
      text,
      backlight: this.backlight,
      cursor: this.cursorOn,
      blink: this.blinkOn,
      cursorX,
      cursorY,
    };
  }
}

export interface SevenSegClockSnapshot {
  values: number[];
  colonValue: boolean;
}

export class Tm1637ClockDecoder {
  private prevClk = true;
  private prevDio = true;
  private inFrame = false;
  private bitIndex = 0;
  private currentByte = 0;
  private byteIndexInFrame = 0;
  private dataAddress = 0;
  private fixedAddress = false;
  private displayOn = true;
  private readonly rawDigits = new Uint8Array(4);

  public updatePins(clkHigh: boolean, dioHigh: boolean): void {
    // START condition: DIO falls while CLK is HIGH
    if (this.prevClk && clkHigh && this.prevDio && !dioHigh) {
      this.inFrame = true;
      this.bitIndex = 0;
      this.currentByte = 0;
      this.byteIndexInFrame = 0;
    }
    // STOP condition: DIO rises while CLK is HIGH
    else if (this.prevClk && clkHigh && !this.prevDio && dioHigh) {
      this.inFrame = false;
    }
    // Rising edge of CLK samples 1 data bit (8 data bits + 1 ACK clock)
    else if (this.inFrame && !this.prevClk && clkHigh) {
      if (this.bitIndex < 8) {
        if (dioHigh) {
          this.currentByte |= 1 << this.bitIndex;
        }
        this.bitIndex++;
      } else {
        // 9th clock is ACK cycle — commit byte
        this.processByte(this.currentByte);
        this.bitIndex = 0;
        this.currentByte = 0;
        this.byteIndexInFrame++;
      }
    }

    this.prevClk = clkHigh;
    this.prevDio = dioHigh;
  }

  private processByte(byte: number): void {
    if (this.byteIndexInFrame === 0) {
      const cmd = byte & 0xc0;
      if (cmd === 0x40) {
        // Data command
        this.fixedAddress = Boolean(byte & 0x04);
      } else if (cmd === 0xc0) {
        // Address command (0xC0..0xC3)
        this.dataAddress = byte & 0x03;
      } else if (cmd === 0x80) {
        // Display control command
        this.displayOn = Boolean(byte & 0x08);
      }
      return;
    }

    // Subsequent bytes after 0xC0..0xC3 are segment bitmasks (bit0=A..bit6=G, bit7=DP/Colon)
    if (this.dataAddress >= 0 && this.dataAddress < 4) {
      this.rawDigits[this.dataAddress] = byte;
      if (!this.fixedAddress) {
        this.dataAddress = (this.dataAddress + 1) & 0x03;
      }
    }
  }

  public getSnapshot(): SevenSegClockSnapshot {
    const values = new Array<number>(32).fill(0);
    if (!this.displayOn) {
      return { values, colonValue: false };
    }
    for (let d = 0; d < 4; d++) {
      const mask = this.rawDigits[d];
      for (let seg = 0; seg < 8; seg++) {
        values[d * 8 + seg] = (mask >> seg) & 1;
      }
    }
    const colonValue = Boolean(this.rawDigits[1] & 0x80);
    return { values, colonValue };
  }
}
