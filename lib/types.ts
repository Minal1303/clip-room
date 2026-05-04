export type Role = "publisher" | "subscriber";

export type CreateRoomResponse = {
  roomId: string;
  publisherUrl: string;   // /room/{id} — cookie carries publisher session
  subscriberUrl: string;  // /r/{id}/{subscriber_token} — one-time exchange
  expiresAt: string;
};
