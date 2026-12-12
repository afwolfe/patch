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

declare function require(id: string): any;
declare const module: { exports: any };
