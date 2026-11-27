import { mapTikTokContentItem } from '@gitroom/nestjs-libraries/integrations/social/tiktok.provider';

describe('mapTikTokContentItem', () => {
  it('converts create_time (unix seconds) to an ISO date', () => {
    const item = mapTikTokContentItem({ id: '1', create_time: 1700000000 });
    expect(item.publishedAt).toBe('2023-11-14T22:13:20.000Z');
  });

  it('maps the counts returned by video/list', () => {
    const item = mapTikTokContentItem({
      id: '7300',
      title: 'Apple Crisp',
      duration: 21,
      share_url: 'https://www.tiktok.com/@cozyfork/video/7300?utm_source=x',
      view_count: 957,
      like_count: 40,
      comment_count: 0,
      share_count: 3,
    });

    expect(item).toMatchObject({
      id: '7300',
      url: 'https://www.tiktok.com/@cozyfork/video/7300',
      title: 'Apple Crisp',
      mediaType: 'VIDEO',
      durationSec: 21,
      metrics: { views: 957, likes: 40, comments: 0, shares: 3 },
    });
  });

  it('keeps a count TikTok did not return undefined instead of 0', () => {
    const item = mapTikTokContentItem({ id: '1', view_count: 5 });
    expect(item.metrics.views).toBe(5);
    expect(item.metrics.likes).toBeUndefined();
  });

  it('lists the metrics the Display API never provides as unavailable', () => {
    const item = mapTikTokContentItem({ id: '1' });

    expect(item.metrics.avgWatchTimeSec).toBeUndefined();
    expect(item.metrics.reach).toBeUndefined();
    expect(item.metrics.saves).toBeUndefined();
    const names = item.unavailable!.map((u) => u.split(':')[0]);
    expect(names).toEqual(
      expect.arrayContaining([
        'avgWatchTimeSec',
        'avgViewPercentage',
        'totalWatchTimeSec',
        'reach',
        'saves',
      ])
    );
  });

  it('falls back to the description and cuts the title to 150 characters', () => {
    const item = mapTikTokContentItem({
      id: '1',
      title: '',
      video_description: 'a'.repeat(200),
    });
    expect(item.title).toBe('a'.repeat(150));
  });
});
