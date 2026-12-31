# RC8 · product and engineering views

[Open the English introduction](../../README.md) · [Türkçe](../../README.tr.md) · [8-second silent comparison](compare.mp4)

## Where does the model change?

The Portable editor produced these frames offline in Chrome 159 with SwiftShader, DPR 1, reduced motion and seed 771992. The left side is RC3 (`5295861`), the right side RC8. Camera settings are shared (yaw 0.56, pitch 0.27, zoom 1). Each build uses its own fixed light rig and framing. The [two lighting trials](lighting.md) isolate the light change. These images do not measure airflow.

![O11D: glass, pump and hoses in the old and new editor](compare-o11d.webp)

![O11D: mounting guides with fan sizes visible](compare-mount.webp)

![APNX V2: contrast of the side and bottom fans](compare-apnx.webp)

![APNX 160 at 390 by 844: controls now clear the chassis](compare-phone.webp)

## How do I check a layout?

[Start from the gallery](start.webp) · [APNX V2 product view](cover.webp) · [Top view at 2560 × 1440, cropped](top.webp) · [Phone](phone.webp)

![Rear O11D: 20 mm off the panel blocks CFD; 20 mm along the rail is accepted](repair.webp)

![Pressure and flow on the selected branch. The operating point is an estimate.](point.webp)

## What does a slower rear fan change?

![O11D at 1450 and 950 RPM. Both maps use the same maximum.](both.webp)

![B minus A, orange for a decrease and teal for an increase, zero in the middle](delta.webp)

![Projected inlet traces in O11D, with hidden segments omitted](lines.webp)

[Field slice](field.webp) · [Heat and synthetic measurement example](energy.webp) · [Grid study](convergence.svg)

## Image sources

Run `node portable/capture-rc8.mjs dist NEW_FOLDER` after [building Portable](../../studio8/README.md). Use the repository root. Images come from the editor, its PNG exports and the gallery. The 1920 × 1080 cover and [1280 × 640 social image](social.png) use the transparent APNX export over a dark background. The silent MP4 uses 96 frames of the actual comparison canvas at 12 fps. No interpolation between solved fields. The stills above remain available without playback. Raw captures are excluded from Git. [Credits](../../NOTICE.md).
