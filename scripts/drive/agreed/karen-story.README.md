# Karen story on Drive: r27 (Kai, 2026-12-10)

Jack's five artifact notes on r26 fixed (Kai relayed them: "Are we able to fix this?").

- `karen-story.list` is now cut r27 (8:02): r26's list with the two replaced clips swapped for `clips/r6/video/r6-r27cityhalla-cityhall-a.mp4` and `clips/r6/video/r6-r27evacb-r7-studio-pres.mp4`, the car's take B `clips/r4/video/r4-car2-car-phone2-b.mp4` added, the 123 finished shots and 10 stems of `timeline/cut-r27`, its `edl.json`, and `renders/karen-story-r27-2026-12-10-youtube.mp4` with its recipe card.
- The r26 list is kept as `karen-story-r26.list`.

# Karen story on Drive: r26 (list now `karen-story-r26.list`) (Kai, 2026-12-07)

Kai: "I think this is a wrap … get this synchronized onto Google Drive, everything we need".

- `karen-story.list` is now cut r26 (8:02): every file inside the story folder that its `edl.json` plays (272: clips, voices, music, the 122 finished shots in `timeline/cut-r26/seg`, the sound stems), the `edl.json`, and the finished film `renders/karen-story-r26-2026-12-07-youtube.mp4` with its recipe card. Pushed with `scripts/drive/push-agreed.sh karen-story --go`.
- Not in it: 53 working files outside the story folder (45 in `~/.cache/karen-seg-r26`, 8 globe renders). The finished shots in `seg/` already contain them.
- The r21 list is kept as `karen-story-r21.list`.

# Karen story on Drive: r21 (list now `karen-story-r21.list`) (Kai, 2026-12-01)

Kai: "send this … upload to Google Drive so that our version is uploaded".

- `karen-story-r21.list` (was `karen-story.list`) is cut r21: every file inside the story folder that its `edl.json` plays (clips, voices, music, the 119 finished shots in `timeline/cut-r21/seg`, the sound stems), the `edl.json`, and the finished film `renders/karen-story-r21-2026-12-01-youtube.mp4`. Pushed with `scripts/drive/push-agreed.sh karen-story --go`.
- **No Premiere project in it:** r21 is not in Premiere. Nothing of Jack's was touched.
- Not in it: 49 working files outside the story folder (the globe renders, polaroids and cards, two GPOM clips). The finished shots in `seg/` already contain them.
- The list below (Jack's) is kept as `karen-story-karen-v4.list`.

# Karen story on Drive (Jack, 2026-11-13)

Jack: "Karen vid.prproj please only upload what is neccary to this file/cut, not the whole folder".

- `karen-story-karen-v4.list` (was `karen-story.list`) holds `Karen vid.prproj` plus every file it references inside `Karen VID NEW!` (105 paths). It is pushed with `scripts/drive/push-agreed.sh karen-story --go`.
- `karen-story.outside.list` holds the 174 files the project references outside that folder:
  - `Karen/narration-v2`
  - `Karen/narrator-auditions`
  - `Karen/vol 4`
  - one file in `songs/Karen`

  Paths are relative to `Desktop\Youtube Vids\animation`. They are on Drive under **Karen Story/_outside/**, with the same structure, 800 MB, checked file for file. Uploaded with:
  `rclone copy "<animation>" badcode:_outside --drive-root-folder-id <karen-story drive id> --files-from karen-story.outside.list --update`
- **Opening on another machine:** pull Karen Story, open `Karen vid.prproj`, and when Premiere asks to relink, point it at one file under `_outside/Karen/narration-v2/…`. The rest relink from the same structure.
- 🔴 Kai holds the Karen baton (2026-11-13 meeting). This only added files to Drive and deleted nothing.
