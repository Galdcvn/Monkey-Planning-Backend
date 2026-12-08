export type ThrowEmoji = '🍌' | '💩';

export interface ThrowEmojiInput {
  roomId: string;
  fromUserId: string;
  targetUserId: string;
  emoji: ThrowEmoji;
}

export interface ThrownEmojiEvent {
  id: string;
  fromUserId: string;
  targetUserId: string;
  emoji: ThrowEmoji;
}
