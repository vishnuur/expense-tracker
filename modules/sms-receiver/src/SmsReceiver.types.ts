export type SmsReceivedEventPayload = {
  body: string;
};

export type SmsReceiverModuleEvents = {
  onSmsReceived: (params: SmsReceivedEventPayload) => void;
};
