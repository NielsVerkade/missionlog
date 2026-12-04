# missionlog
Build with Claude. Connect Claude with any source you like and use this Artifact to keep your To Do list.

## Preview

Shown with sample data. The left one is on a laptop in dark mode, the right one on a phone in light mode.

<img src="docs/desktop.png" alt="MissionLog on a laptop in dark mode, with folders in a sidebar and to-dos in groups with coloured due dates" width="560"> <img src="docs/phone.png" alt="MissionLog on a phone in light mode" width="200">

## What it does

MissionLog is a to-do list that runs as a claude.ai artifact with its own database. You get folders, groups inside folders, due dates that change colour as they get closer, and done to-dos that drop to the bottom and move to an archive after 30 days. It works on a laptop and a phone, in portrait and landscape. There are four themes, and you can download a backup as one JSON file and restore from it.

Because the data lives in an artifact database, you can also change the list from any Claude chat, including the phone app and Claude Code: "Add 'Send the quote to Jansen' to MissionLog, folder Work, due Friday."

## Make your own copy

Your copy is a new artifact in your own claude.ai account. Its database is yours alone: nobody else can read it, and you start with an empty list.

You need Claude with the claude.ai artifact tools (`publish_files` and `declare_capabilities`), for example Claude Code in the Claude desktop app.

1. Clone the repo:

   ```bash
   git clone https://github.com/NielsVerkade/missionlog.git
   ```

2. Open the folder in Claude Code and ask:

   > Publish this folder as a new claude.ai artifact of mine called MissionLog. Follow "Make your own copy" in README.md, then put my new slug and URL in CLAUDE.md.

3. Open the link Claude gives you and make your first folder. On first load the page writes `meta/readme` into your database: the data format and write rules that other Claude chats read before they change your list.

### Steps for Claude

1. Create the artifact with `publish_files` and no slug: title `MissionLog`, icon `checklist`. Send `index.html`, `css/base.css`, `css/themes.css`, every file under `js/` (keep the folder paths, including `js/ui/`) and `contract/readme.json`. Leave out `test/`, `docs/`, `README.md` and `CLAUDE.md`.
2. Call `read_declaration` on the new slug, then `declare_capabilities` with its version as `base_version` and:

   ```json
   {"db": {"rules": [{"path": "", "read": "owner", "write": "owner"}]}, "downloads": true}
   ```

3. In `CLAUDE.md`, replace the slug, the URL and the owner's name with the new ones. Keep the publish rules: later updates go to this new slug with `mode: "replace"`.

## Ask Claude from anywhere

To have Claude put every to-do you mention into MissionLog, paste this into your claude.ai preferences (Settings > Profile) and, for Claude Code, into `~/.claude/CLAUDE.md`. Replace `YOUR-SLUG` with your artifact's slug.

```
MissionLog is my personal to-do list: a claude.ai artifact with its own database (slug YOUR-SLUG). Whenever I ask you to create, add or note a to-do, a task or a reminder, put it in MissionLog with the artifact database tools (db_get, db_list, db_query, db_write), unless I name another place. Before your first write in a chat, read meta/readme in that database. It describes the data format and the write rules, and you must follow it.

Before you add the to-do, check that you know these three things:
1. Folder. Read the existing folders. If I named one, or only one fits clearly, use it. Otherwise ask which folder, and list the existing folder names as choices.
2. Group. Read the groups in that folder. If the folder has groups and I didn't say which one, ask, with "no group" as one of the choices. If the folder has no groups, don't ask.
3. Due date. If I gave no date, ask when it's due, with "no due date" as one of the choices. Turn words like "Friday" or "next week" into a real date and repeat it back in the confirmation.

Put all the missing questions in one message instead of asking one at a time. Don't ask about things I already told you. If the title is vague (for example "call him"), ask what the to-do should say.

After adding it, confirm in one line: title, folder, group, and due date.
```

## Development

The page is plain HTML, CSS and JavaScript with no build step. `CLAUDE.md` describes the code layout and the data contract.

- Unit tests: `node --test "test/*.test.js"`
- In a browser: serve the folder and open `test/test.html`. It loads the real page against a stand-in database with sample data.
