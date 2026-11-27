import {
  mapYoutubeContentItems,
  parseYoutubeDuration,
} from '@gitroom/nestjs-libraries/integrations/social/youtube.provider';

describe('parseYoutubeDuration', () => {
  it.each([
    ['PT45S', 45],
    ['PT1M30S', 90],
    ['PT15M33S', 933],
    ['PT1H2M3S', 3723],
    ['P1DT2H', 93600],
    ['P0D', 0],
  ])('parses %s to %i seconds', (iso, seconds) => {
    expect(parseYoutubeDuration(iso)).toBe(seconds);
  });

  it('returns undefined for a missing or invalid duration', () => {
    expect(parseYoutubeDuration(undefined)).toBeUndefined();
    expect(parseYoutubeDuration('invalid')).toBeUndefined();
  });
});

describe('mapYoutubeContentItems', () => {
  const video = (id: string, duration: string, viewCount = '100') => ({
    id,
    snippet: {
      title: `Video ${id}`,
      publishedAt: '2026-11-27T10:00:00Z',
    },
    contentDetails: { duration },
    statistics: { viewCount, likeCount: '7', commentCount: '1' },
  });

  const report = {
    columnHeaders: [
      { name: 'video' },
      { name: 'views' },
      { name: 'estimatedMinutesWatched' },
      { name: 'averageViewDuration' },
      { name: 'averageViewPercentage' },
    ],
    rows: [['b', 40, 3, 12, 55.5] as any[]],
  };

  it('joins the analytics rows to the videos by id', () => {
    const [a, b] = mapYoutubeContentItems(
      [video('a', 'PT30S'), video('b', 'PT40S')],
      report
    );

    expect(b.metrics).toMatchObject({
      avgWatchTimeSec: 12,
      avgViewPercentage: 55.5,
      totalWatchTimeSec: 180,
    });
    expect(a.metrics.avgWatchTimeSec).toBeUndefined();
    expect(a.unavailable!.join(' ')).toContain('avgWatchTimeSec');
  });

  it('takes the views from the Data API, not from the delayed analytics', () => {
    const [, b] = mapYoutubeContentItems(
      [video('a', 'PT30S'), video('b', 'PT40S', '250')],
      report
    );
    expect(b.metrics.views).toBe(250);
  });

  it('keeps the videos when the analytics report is empty or failed', () => {
    for (const empty of [undefined, { columnHeaders: [], rows: [] }]) {
      const [a] = mapYoutubeContentItems([video('a', 'PT30S')], empty);
      expect(a.metrics.views).toBe(100);
      expect(a.metrics.avgWatchTimeSec).toBeUndefined();
      expect(a.unavailable!.join(' ')).toContain('24-72h');
    }
  });

  it('gives the reason of a failed analytics request instead of the lag', () => {
    const [a] = mapYoutubeContentItems(
      [video('a', 'PT30S')],
      undefined,
      'Insufficient permission'
    );
    expect(a.metrics.views).toBe(100);
    expect(a.unavailable).toContain(
      'avgWatchTimeSec: YouTube Analytics request failed (Insufficient permission)'
    );
    expect(a.unavailable!.join(' ')).not.toContain('24-72h');
  });

  it('lists each missing watch time metric separately', () => {
    const [a] = mapYoutubeContentItems([video('a', 'PT30S')], undefined);
    const names = a.unavailable!.map((u) => u.split(':')[0]);
    expect(names).toEqual(
      expect.arrayContaining([
        'avgWatchTimeSec',
        'avgViewPercentage',
        'totalWatchTimeSec',
      ])
    );
  });

  it('maps the video fields and marks short videos as shorts', () => {
    const [a, long] = mapYoutubeContentItems(
      [video('a', 'PT59S'), video('c', 'PT10M')],
      undefined
    );

    expect(a).toMatchObject({
      id: 'a',
      url: 'https://www.youtube.com/watch?v=a',
      title: 'Video a',
      publishedAt: '2026-11-27T10:00:00.000Z',
      mediaType: 'SHORTS',
      durationSec: 59,
      metrics: { views: 100, likes: 7, comments: 1 },
    });
    expect(long.mediaType).toBe('VIDEO');
  });

  it('leaves the metrics YouTube does not give undefined', () => {
    const [a] = mapYoutubeContentItems([video('a', 'PT30S')], report);
    expect(a.metrics.shares).toBeUndefined();
    expect(a.metrics.saves).toBeUndefined();
    expect(a.metrics.reach).toBeUndefined();
    const names = a.unavailable!.map((u) => u.split(':')[0]);
    expect(names).toEqual(expect.arrayContaining(['shares', 'saves', 'reach']));
  });
});
