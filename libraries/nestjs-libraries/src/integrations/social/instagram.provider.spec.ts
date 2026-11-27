import {
  instagramContentMetrics,
  mapInstagramContentItem,
} from '@gitroom/nestjs-libraries/integrations/social/instagram.provider';

const insight = (name: string, value: number) => ({
  name,
  period: 'lifetime',
  values: [{ value }],
});

describe('instagramContentMetrics', () => {
  it('asks the watch time metrics for reels only', () => {
    expect(instagramContentMetrics('REELS')).toEqual(
      expect.arrayContaining([
        'ig_reels_avg_watch_time',
        'ig_reels_video_view_total_time',
      ])
    );
    expect(instagramContentMetrics('FEED')).not.toContain(
      'ig_reels_avg_watch_time'
    );
    expect(instagramContentMetrics('FEED')).not.toContain(
      'ig_reels_video_view_total_time'
    );
  });

  it('never asks the metrics removed from the Graph API', () => {
    for (const type of ['REELS', 'FEED', undefined]) {
      const metrics = instagramContentMetrics(type);
      for (const removed of ['plays', 'impressions', 'video_views']) {
        expect(metrics).not.toContain(removed);
      }
    }
  });
});

describe('mapInstagramContentItem', () => {
  const reel = {
    id: '1789',
    caption: 'Apple Crisp in 20 seconds',
    media_type: 'VIDEO',
    media_product_type: 'REELS',
    timestamp: '2026-11-26T18:00:00+0000',
    permalink: 'https://www.instagram.com/reel/abc/',
    like_count: 12,
    comments_count: 2,
  };

  it('converts the reels watch time from milliseconds to seconds', () => {
    const item = mapInstagramContentItem(reel, [
      insight('views', 1500),
      insight('ig_reels_avg_watch_time', 7400),
      insight('ig_reels_video_view_total_time', 11100000),
    ]);

    expect(item.metrics.views).toBe(1500);
    expect(item.metrics.avgWatchTimeSec).toBe(7.4);
    expect(item.metrics.totalWatchTimeSec).toBe(11100);
  });

  it('maps the reel fields and the insights', () => {
    const item = mapInstagramContentItem(reel, [
      insight('reach', 900),
      insight('likes', 13),
      insight('comments', 3),
      insight('shares', 4),
      insight('saved', 5),
    ]);

    expect(item).toMatchObject({
      id: '1789',
      url: 'https://www.instagram.com/reel/abc/',
      title: 'Apple Crisp in 20 seconds',
      publishedAt: '2026-11-26T18:00:00.000Z',
      mediaType: 'REELS',
      metrics: { reach: 900, likes: 13, comments: 3, shares: 4, saves: 5 },
    });
  });

  it('marks watch time unavailable for a picture', () => {
    const item = mapInstagramContentItem(
      {
        ...reel,
        media_type: 'IMAGE',
        media_product_type: 'FEED',
      },
      [insight('views', 10)]
    );

    expect(item.mediaType).toBe('IMAGE');
    expect(item.metrics.avgWatchTimeSec).toBeUndefined();
    expect(item.unavailable!.join(' ')).toContain('avgWatchTimeSec');
  });

  it('normalizes a carousel', () => {
    const item = mapInstagramContentItem(
      { ...reel, media_type: 'CAROUSEL_ALBUM', media_product_type: 'FEED' },
      []
    );
    expect(item.mediaType).toBe('CAROUSEL');
  });

  it('keeps the base fields when the insights request failed', () => {
    const item = mapInstagramContentItem(
      reel,
      new Error('(#10) Not enough viewers')
    );

    expect(item.id).toBe('1789');
    expect(item.metrics.likes).toBe(12);
    expect(item.metrics.comments).toBe(2);
    expect(item.metrics.views).toBeUndefined();
    expect(item.unavailable!.join(' ')).toContain('Not enough viewers');
    const names = item.unavailable!.map((u) => u.split(':')[0]);
    expect(names).toEqual(
      expect.arrayContaining([
        'views',
        'reach',
        'shares',
        'saves',
        'avgWatchTimeSec',
        'totalWatchTimeSec',
      ])
    );
  });

  it('leaves a metric Instagram did not return undefined instead of 0', () => {
    const item = mapInstagramContentItem(reel, [insight('views', 0)]);
    expect(item.metrics.views).toBe(0);
    expect(item.metrics.reach).toBeUndefined();
  });
});
