# MUSHII Daily Status Publisher

MUSHII publishes two separate WhatsApp Status posts using Africa/Kigali time:

- **Daily video:** keeps its existing configured schedule and existing media source.
- **Daily 2D action image:** enabled by default at **07:00**. MUSHII generates a vertical 1080×1920 PNG poster with a daily action, practical next step, rotating colour palette and MUSHII branding.

The former **11:00 text Status is retired**. Old text entries and their configuration are left in the data file for compatibility, but they are not scheduled or published. The existing WhatsApp session, contacts, imported VCF numbers and video file are not changed by this feature.

## Commands

- `.autopost` — show the current schedule.
- `.autopost image on` / `.autopost image off` — enable or pause the daily image.
- `.autopost time image 07:00` — set its time (24-hour Kigali time).
- `.autopost test image` — publish an image immediately for testing.
- `.autopost test video` — publish the current daily video immediately.
- `.autopost video on` / `.autopost video off` — control a saved daily video when it is not a fixed bundled asset.

The image message is selected deterministically by Kigali calendar date, so retries on the same date use the same creative and consecutive dates rotate to different action messages. A successful WhatsApp server acknowledgement is required before the daily marker is saved.
