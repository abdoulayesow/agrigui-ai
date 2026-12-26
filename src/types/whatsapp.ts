export interface WebhookPayload {
  object: string;
  entry: WebhookEntry[];
}

export interface WebhookEntry {
  id: string;
  changes: WebhookChange[];
}

export interface WebhookChange {
  value: WebhookValue;
  field: string;
}

export interface WebhookValue {
  messaging_product: string;
  metadata: {
    display_phone_number: string;
    phone_number_id: string;
  };
  contacts?: WebhookContact[];
  messages?: WebhookMessage[];
  statuses?: WebhookStatus[];
}

export interface WebhookContact {
  profile: {
    name: string;
  };
  wa_id: string;
}

export interface WebhookMessage {
  from: string;
  id: string;
  timestamp: string;
  type: WebhookMessageType;
  text?: {
    body: string;
  };
  image?: {
    id: string;
    mime_type: string;
    sha256: string;
    caption?: string;
  };
  interactive?: {
    type: string;
    button_reply?: {
      id: string;
      title: string;
    };
    list_reply?: {
      id: string;
      title: string;
      description?: string;
    };
  };
  audio?: {
    id: string;
    mime_type: string;
  };
  location?: {
    latitude: number;
    longitude: number;
    name?: string;
    address?: string;
  };
  group_id?: string;
  context?: {
    from?: string;
    id?: string;
    group_id?: string;
  };
}

export type WebhookMessageType =
  | 'text'
  | 'image'
  | 'interactive'
  | 'location'
  | 'audio'
  | 'video'
  | 'document'
  | 'sticker'
  | 'reaction'
  | 'contacts'
  | 'button'
  | 'order'
  | 'system'
  | 'unsupported';

export interface WebhookStatus {
  id: string;
  status: string;
  timestamp: string;
  recipient_id: string;
}

export interface SendTextMessage {
  type: 'text';
  text: {
    body: string;
  };
}

export interface InteractiveButton {
  type: 'reply';
  reply: {
    id: string;
    title: string;
  };
}

export interface SendInteractiveButtonMessage {
  type: 'interactive';
  interactive: {
    type: 'button';
    body: {
      text: string;
    };
    action: {
      buttons: InteractiveButton[];
    };
  };
}

export interface SendInteractiveListMessage {
  type: 'interactive';
  interactive: {
    type: 'list';
    body: {
      text: string;
    };
    action: {
      button: string;
      sections: Array<{
        title: string;
        rows: Array<{
          id: string;
          title: string;
          description?: string;
        }>;
      }>;
    };
  };
}

export interface SendInteractiveCtaUrlMessage {
  type: 'interactive';
  interactive: {
    type: 'cta_url';
    body: {
      text: string;
    };
    action: {
      name: 'cta_url';
      parameters: {
        display_text: string;
        url: string;
      };
    };
  };
}

export type SendMessagePayload =
  | SendTextMessage
  | SendInteractiveButtonMessage
  | SendInteractiveListMessage
  | SendInteractiveCtaUrlMessage;
