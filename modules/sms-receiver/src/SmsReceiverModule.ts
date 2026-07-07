import { NativeModule, requireNativeModule } from "expo";

import { SmsReceiverModuleEvents } from "./SmsReceiver.types";

declare class SmsReceiverModule extends NativeModule<SmsReceiverModuleEvents> {
  startListening(): void;
  stopListening(): void;
}

// This call loads the native module object from the JSI.
export default requireNativeModule<SmsReceiverModule>("SmsReceiver");
