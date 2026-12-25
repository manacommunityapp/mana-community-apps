import React, { memo } from 'react';
import { View, Text, StyleSheet, Linking, TouchableOpacity } from 'react-native';
import { CachedImage as Image } from '@/components/common/CachedImage';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import type { ChatAttachmentDto } from '@/types/api';
import type { LocalMessage } from '@/hooks/useChatWindow';
import { COLORS, getInitials } from '@/constants/config';

// ── Date separator between message groups ─────────────────────
export function DateSeparator({ date }: { date: Date }) {
  let label: string;
  if (isToday(date))          label = 'Today';
  else if (isYesterday(date)) label = 'Yesterday';
  else                        label = format(date, 'MMMM d, yyyy');

  return (
    <View style={sep.row}>
      <View style={sep.line} />
      <Text style={sep.label}>{label}</Text>
      <View style={sep.line} />
    </View>
  );
}

const sep = StyleSheet.create({
  row:   { flexDirection: 'row', alignItems: 'center', marginVertical: 12, paddingHorizontal: 16 },
  line:  { flex: 1, height: 1, backgroundColor: COLORS.border },
  label: { fontSize: 12, color: COLORS.textMuted, fontFamily: 'DMSans-Medium', fontWeight: '500', marginHorizontal: 10 },
});

// ── Read receipt ticks ─────────────────────────────────────────
function Ticks({ readAt }: { readAt?: string }) {
  return (
    <Text style={[tick.base, readAt ? tick.read : tick.sent]}>
      {readAt ? '✓✓' : '✓'}
    </Text>
  );
}

const tick = StyleSheet.create({
  base: { fontSize: 12, marginLeft: 4 },
  sent: { color: COLORS.textMuted },
  read: { color: '#60A5FA' },   // blue double-tick
});

// ── Avatar initials ────────────────────────────────────────────
function MiniAvatar({ name }: { name: string }) {
  return (
    <View style={av.wrap}>
      <Text style={av.text}>{getInitials(name)}</Text>
    </View>
  );
}

const av = StyleSheet.create({
  wrap: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.secondary, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end', marginRight: 6 },
  text: { color: '#fff', fontSize: 12, fontFamily: 'DMSans-Bold', fontWeight: '700' },
});

// ── System message ─────────────────────────────────────────────
function SystemBubble({ content }: { content: string }) {
  return (
    <View style={sys.wrap}>
      <Text style={sys.text}>{content}</Text>
    </View>
  );
}

const sys = StyleSheet.create({
  wrap: { alignItems: 'center', marginVertical: 4 },
  text: { fontSize: 12, color: COLORS.textMuted, backgroundColor: '#F3F4F6', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
});

// ── Attachment rendering ──────────────────────────────────────
function AttachmentList({ attachments, isMine }: { attachments: ChatAttachmentDto[]; isMine: boolean }) {
  return (
    <View style={att.container}>
      {attachments.map((a) => {
        const isImage = a.contentType.startsWith('image/');
        if (isImage) {
          return (
            <Image
              key={a.id}
              source={{ uri: a.fileUrl }}
              style={att.image}
              resizeMode="cover"
            />
          );
        }
        const sizeLabel = a.sizeBytes < 1024 * 1024
          ? `${Math.round(a.sizeBytes / 1024)} KB`
          : `${(a.sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
        return (
          <TouchableOpacity
            key={a.id}
            style={att.file}
            onPress={() => Linking.openURL(a.fileUrl).catch(() => {})}
          >
            <Text style={att.fileIcon}>📄</Text>
            <View style={att.fileMeta}>
              <Text style={[att.fileName, isMine && att.fileNameMine]} numberOfLines={1}>{a.fileName}</Text>
              <Text style={[att.fileSize, isMine && att.fileSizeMine]}>{sizeLabel}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const att = StyleSheet.create({
  container:    { gap: 6, marginBottom: 4 },
  image:        { width: '100%', aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#E5E7EB' },
  file:         { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 8, backgroundColor: 'rgba(0,0,0,0.06)', borderRadius: 10 },
  fileIcon:     { fontSize: 24 },
  fileMeta:     { flex: 1 },
  fileName:     { fontSize: 13, fontFamily: 'DMSans-Medium', fontWeight: '500', color: COLORS.text },
  fileNameMine: { color: '#fff' },
  fileSize:     { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  fileSizeMine: { color: 'rgba(255,255,255,0.7)' },
});

// ── Main MessageBubble ─────────────────────────────────────────
interface Props {
  message: LocalMessage;
  isMine: boolean;
  showAvatar: boolean;
  prevMessage?: LocalMessage;
  searchQuery?: string;
  isCurrentMatch?: boolean;
  onLongPress?: (message: LocalMessage) => void;
  onReact?: (message: LocalMessage, emoji: string) => void;
  onVotePoll?: (message: LocalMessage, optionId: string) => void;
}

function HighlightedText({
  text,
  query,
  style,
  highlightStyle,
}: {
  text: string;
  query?: string;
  style: any;
  highlightStyle: any;
}) {
  if (!query || !query.trim()) {
    return <Text style={style}>{text}</Text>;
  }
  const cleanQ = query.trim().toLowerCase();
  const lower = text.toLowerCase();
  if (!lower.includes(cleanQ)) {
    return <Text style={style}>{text}</Text>;
  }

  const parts: { str: string; match: boolean }[] = [];
  let curr = 0;
  while (curr < text.length) {
    const nextIdx = text.toLowerCase().indexOf(cleanQ, curr);
    if (nextIdx === -1) {
      parts.push({ str: text.slice(curr), match: false });
      break;
    }
    if (nextIdx > curr) {
      parts.push({ str: text.slice(curr, nextIdx), match: false });
    }
    parts.push({ str: text.slice(nextIdx, nextIdx + cleanQ.length), match: true });
    curr = nextIdx + cleanQ.length;
  }

  return (
    <Text style={style}>
      {parts.map((p, i) => (
        <Text key={i} style={p.match ? highlightStyle : undefined}>
          {p.str}
        </Text>
      ))}
    </Text>
  );
}

export const MessageBubble = memo(function MessageBubble({
  message, isMine, showAvatar, prevMessage, searchQuery, isCurrentMatch, onLongPress, onReact, onVotePoll,
}: Props) {
  if (message.type === 'system') {
    return <SystemBubble content={message.content} />;
  }

  const msgDate  = new Date(message.createdAt);
  const prevDate = prevMessage ? new Date(prevMessage.createdAt) : null;
  const showSep  = !prevDate || !isSameDay(msgDate, prevDate);

  return (
    <>
      {showSep && <DateSeparator date={msgDate} />}

      <View style={[bub.row, isMine ? bub.rowMine : bub.rowTheirs, isCurrentMatch && bub.focusedMatch]}>

        {!isMine && (showAvatar
          ? <MiniAvatar name={message.senderName} />
          : <View style={{ width: 34 }} />
        )}

        <TouchableOpacity
          activeOpacity={0.8}
          onLongPress={() => onLongPress?.(message)}
          delayLongPress={400}
          style={[bub.bubble, isMine ? bub.mine : bub.theirs]}
        >
          {/* Sender name — only show in groups/when needed */}
          {!isMine && showAvatar && (
            <Text style={bub.senderName}>{message.senderName}</Text>
          )}

          {/* Reply preview */}
          {message._replyToPreview && (
            <View style={{ borderLeftWidth: 2, borderLeftColor: isMine ? '#fff' : COLORS.primary, paddingLeft: 8, marginBottom: 4, opacity: 0.9 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: isMine ? '#fff' : COLORS.primary }} numberOfLines={1}>
                {message._replyToPreview.senderName}
              </Text>
              <Text style={{ fontSize: 11, color: isMine ? 'rgba(255,255,255,0.8)' : COLORS.textMuted }} numberOfLines={1}>
                {message._replyToPreview.contentPreview || '[Media]'}
              </Text>
            </View>
          )}

          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <AttachmentList attachments={message.attachments} isMine={isMine} />
          )}

          {/* Interactive Poll */}
          {message._commType === 'POLL' && Array.isArray(message._metadata?.options) ? (
            <View style={{ gap: 6, marginVertical: 4 }}>
              <Text style={[bub.content, isMine ? bub.contentMine : bub.contentTheirs, { fontWeight: '700' }]}>
                📊 {message._metadata?.question || message.content}
              </Text>
              {(message._metadata.options as Array<{ id: string; label: string }>).map((opt) => {
                const count = Number(message._metadata?.voteCounts?.[opt.id] ?? 0);
                const voted = (message._metadata?.myVotes as string[] | undefined)?.includes(opt.id);
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => onVotePoll?.(message, opt.id)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: voted ? '#FDE047' : 'rgba(148,163,184,0.4)',
                      backgroundColor: voted ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.06)',
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: voted ? '700' : '500', color: isMine ? '#fff' : COLORS.text }}>
                      {opt.label}
                    </Text>
                    <Text style={{ fontSize: 12, color: isMine ? '#fff' : COLORS.textMuted }}>{count}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          {/* Text content — hide placeholder "[attachment]" when files are present */}
          {message._commType !== 'POLL' && !(message.attachments?.length && message.content === '[attachment]') && (
            <HighlightedText
              text={message.content}
              query={searchQuery}
              style={[bub.content, isMine ? bub.contentMine : bub.contentTheirs]}
              highlightStyle={isMine ? bub.highlightMine : bub.highlightTheirs}
            />
          )}

          {message._reactions && message._reactions.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
              {message._reactions.map((r) => (
                <TouchableOpacity
                  key={r.emoji}
                  onPress={() => onReact?.(message, r.emoji)}
                  style={{
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                    borderRadius: 12,
                    backgroundColor: r.reactedByMe ? 'rgba(79,70,229,0.2)' : 'rgba(148,163,184,0.15)',
                  }}
                >
                  <Text style={{ fontSize: 12, color: isMine ? '#fff' : COLORS.text }}>{r.emoji} {r.count}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={bub.meta}>
            {message._isPinned && <Text style={{ fontSize: 10, marginRight: 3 }}>📌</Text>}
            {message._isStarred && <Text style={{ fontSize: 10, marginRight: 3 }}>⭐</Text>}
            {message._isEdited && (
              <Text style={[bub.time, isMine ? bub.timeMine : bub.timeTheirs, { marginRight: 4 }]}>edited</Text>
            )}
            {message._failed && (
              <Text style={bub.failedLabel}>{message._clientMessageId ? 'Queued' : 'Failed'}</Text>
            )}
            <Text style={[bub.time, isMine ? bub.timeMine : bub.timeTheirs]}>
              {format(msgDate, 'h:mm a')}
            </Text>
            {isMine && !message._failed && <Ticks readAt={message.readAt} />}
          </View>
        </TouchableOpacity>
      </View>
    </>
  );
});

const bub = StyleSheet.create({
  row:          { flexDirection: 'row', marginVertical: 2, paddingHorizontal: 12, alignItems: 'flex-end' },
  rowMine:      { justifyContent: 'flex-end' },
  rowTheirs:    { justifyContent: 'flex-start' },
  bubble:       { maxWidth: '75%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, elevation: 1 },
  mine:         { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  theirs:       { backgroundColor: COLORS.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: COLORS.border },
  senderName:   { fontSize: 12, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.primary, marginBottom: 3 },
  content:      { fontSize: 15, lineHeight: 21 },
  contentMine:  { color: '#fff' },
  contentTheirs:{ color: COLORS.text },
  meta:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4, gap: 2 },
  time:         { fontSize: 11 },
  timeMine:     { color: 'rgba(255,255,255,0.7)' },
  timeTheirs:   { color: COLORS.textMuted },
  highlightMine:{ backgroundColor: '#FDE047', color: '#1E1B4B', fontWeight: '700' },
  highlightTheirs:{ backgroundColor: '#FEF08A', color: '#854D0E', fontWeight: '700' },
  focusedMatch: { backgroundColor: 'rgba(254, 240, 138, 0.18)', borderRadius: 8 },
  failedLabel: { fontSize: 11, color: '#EF4444', fontFamily: 'DMSans-Medium', fontWeight: '500', marginRight: 4 },
});
