interface PebbleEvent {
  type: string;
  payload?: any;
  response?: string;
}

declare const Pebble: {
  addEventListener(type: string, handler: (e: PebbleEvent) => void): void;
  sendAppMessage(
    data: { [key: string]: any },
    ack?: (e: PebbleEvent) => void,
    nack?: (e: PebbleEvent) => void
  ): void;
  openURL(url: string): void;
  getActiveWatchInfo(): { platform: string; model: string; firmware: any };
};

// ES2015 API guarded by a typeof check at its call site; the es5 lib omits it.
interface StringConstructor {
  fromCodePoint(...codePoints: number[]): string;
}

declare function require(id: string): any;
declare const module: { exports: any };
