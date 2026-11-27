import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class IntegrationContentAnalyticsTool implements AgentToolInterface {
  constructor(private _integrationService: IntegrationService) {}
  name = 'integrationContentAnalyticsTool';
  optionalOnSelfHosted = true;

  run() {
    return createTool({
      id: 'integrationContentAnalyticsTool',
      mcp: {
        annotations: {
          title: 'Channel Content Analytics',
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      description: `
Get the analytics of each of the latest posts (videos, reels, shorts...) of one channel (integration), newest first, to compare them one by one.
It reads the posts directly from the platform, so it also covers posts that were published outside Postiz and have no post in Postiz.
Pass the channel "id" from the integrationList tool.
The metrics differ per platform: a metric the platform does not give is missing (never 0) and listed in "unavailable" with the reason.
YouTube watch time (avgWatchTimeSec, avgViewPercentage, totalWatchTimeSec) lags 24-72 hours behind, views are up to date.
The data is loaded from the platform and kept for 15 minutes, so calling again within 15 minutes returns the same numbers.
An empty list means the channel has no posts in this period, the platform has no content analytics, or the channel has to be reconnected.
If the channel is not found or the platform refused the request, the result contains output.errors.
`,
      inputSchema: z.object({
        id: z.string().describe('The "id" of the channel (integration)'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe(
            'How many of the latest posts to load, up to 50. Defaults to 20'
          ),
        days: z
          .number()
          .int()
          .min(1)
          .optional()
          .describe(
            'Only load the posts published in the last days, for example 7 or 30. Defaults to no limit'
          ),
      }),
      outputSchema: z.object({
        output: z
          .object({
            items: z.array(
              z.object({
                id: z.string().describe('The id of the post on the platform'),
                url: z.string().optional(),
                title: z
                  .string()
                  .optional()
                  .describe('Title or caption, first 150 characters'),
                publishedAt: z
                  .string()
                  .optional()
                  .describe('ISO 8601 date in UTC'),
                mediaType: z
                  .string()
                  .optional()
                  .describe('VIDEO, REELS, SHORTS, IMAGE, CAROUSEL...'),
                durationSec: z.number().optional(),
                metrics: z.object({
                  views: z.number().optional(),
                  reach: z.number().optional(),
                  likes: z.number().optional(),
                  comments: z.number().optional(),
                  shares: z.number().optional(),
                  saves: z.number().optional(),
                  avgWatchTimeSec: z.number().optional(),
                  avgViewPercentage: z.number().optional(),
                  totalWatchTimeSec: z.number().optional(),
                }),
                unavailable: z
                  .array(z.string())
                  .optional()
                  .describe(
                    'The metrics the platform does not give, with the reason'
                  ),
              })
            ),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const org = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        );

        try {
          const items = await this._integrationService.checkContentAnalytics(
            org,
            inputData.id,
            inputData.limit || 20,
            inputData.days
          );

          return { output: { items } };
        } catch (err: any) {
          return {
            output: {
              errors: err?.message || 'Could not load the content analytics',
            },
          };
        }
      },
    });
  }
}
