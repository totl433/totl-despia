import React from 'react';
import { Image, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { TotlText, useTokens } from '@totl/ui';

import { TEAM_BADGES } from '../../lib/teamBadges';
import { FeedFeatureBadge, FeedFeatureHeader } from './FeedFeatureHeader';
import { MATCH_DAY_CREST as CREST, MATCH_DAY_DISC as DISC, MATCH_DAY_STEP as STEP, crestsThatFit } from './matchDayCrests';

const BACKGROUND = require('../../../assets/matchDay/match-day-card-bg.png');

/** Figma 496:63395: M02 Here We Go, orange, with the league's top teams along the bottom. */
export const MATCH_DAY_CARD = {
  /** The background's base orange, shown until the image draws. */
  background: '#FF5A3D',
  text: '#F7F6F6',
  eyebrow: '#8D2925',
  badge: 'rgba(255,255,255,0.3)',
  disc: '#F7F6F6',
};

/** The Figma background, cropped to fill the card whatever its height. */
export function MatchDayFeedBackground() {
  return (
    <View style={{ flex: 1, backgroundColor: MATCH_DAY_CARD.background }}>
      <Image source={BACKGROUND} fadeDuration={0} resizeMode="cover" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' }} />
    </View>
  );
}

/** MATCH DAY eyebrow, title and line, with the bolt badge (Figma 496:63396), on M01 and M02. No time: the start of the week isn't a timestamped event. */
export function MatchDayFeedCardHeader({ title, body }: { title: string; body?: string | null }) {
  return (
    <FeedFeatureHeader
      eyebrow="Match day"
      eyebrowColor={MATCH_DAY_CARD.eyebrow}
      title={title}
      line={body}
      // Figma has 12pt between title and line, the same as the fixtures card.
      lineGap={4}
      textColor={MATCH_DAY_CARD.text}
      badge={
        <FeedFeatureBadge color={MATCH_DAY_CARD.badge}>
          <Ionicons name="flash" size={15} color={MATCH_DAY_CARD.eyebrow} />
        </FeedFeatureBadge>
      }
    />
  );
}

/** M01's countdown to the predictions deadline, in the slot M02's crests take, about the same height. */
export function MatchDayCountdown({ value }: { value: string }) {
  const t = useTokens();
  return (
    <View accessible accessibilityLabel={`Picks lock in ${value}`} style={{ gap: 4 }}>
      <TotlText style={{ fontFamily: t.font.bold, fontSize: 12, lineHeight: 14, textTransform: 'uppercase', color: MATCH_DAY_CARD.eyebrow }}>
        Picks lock in
      </TotlText>
      <TotlText style={{ fontFamily: t.font.regular, fontSize: 28, lineHeight: 33, color: MATCH_DAY_CARD.text, fontVariant: ['tabular-nums'] }}>
        {value}
      </TotlText>
    </View>
  );
}

/** The league's top teams, 1st on the left, as many as fit; each later crest overlaps the one before. */
export function MatchDayCrestRow({ codes }: { codes: string[] }) {
  const known = React.useMemo(() => codes.filter((code) => TEAM_BADGES[code]), [codes]);
  const [width, setWidth] = React.useState(0);
  const shown = known.slice(0, crestsThatFit(width, known.length));
  if (!known.length) return null;
  return (
    <View
      accessible
      accessibilityLabel={`Top of the table: ${known.slice(0, Math.max(shown.length, 1)).join(', ')}`}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', height: DISC }}
    >
      {shown.map((code, index) => (
        <View
          key={code}
          style={{
            width: DISC,
            height: DISC,
            borderRadius: DISC / 2,
            marginLeft: index === 0 ? 0 : STEP - DISC,
            backgroundColor: MATCH_DAY_CARD.disc,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Image source={TEAM_BADGES[code]} style={{ width: CREST, height: CREST }} resizeMode="contain" />
        </View>
      ))}
    </View>
  );
}
