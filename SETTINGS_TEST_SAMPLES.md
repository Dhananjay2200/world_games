# World Game settings and category tests

Use a local or staging site. Record the current settings, change one tab at a time, click **Save Changes**, then reload. Open the public site in a fresh tab to verify visible changes. Restore previous values afterward. The newsletter button contacts real subscribers.

## Admin → Settings

| Tab | Sample input | Expected result |
| --- | --- | --- |
| General | X URL `https://x.com/example` | Footer X link uses the saved address. Branding and grievance details are stored only. |
| Publishing | Daily target `209`, interval `5`, mode `interval` | Automation reports 209 and 300 seconds. Try 199 or a 0-minute interval and verify the previous values remain. Saving does not start automation. |
| Hero | Half-life `8`, maximum `24`, live strip off | Values survive reload. The hero still uses the first feed article. |
| Languages | Enable menu limit and select Hindi and Gujarati | Header offers English, Hindi and Gujarati. Turn the limit off to show all 15. This checks navigation labels without requiring article translation. Indexing is a stored preference. |
| Integrations | Keep the real GA4 ID. Try invalid ID `wrong` on staging | Save fails. Reload to recover the original ID. SMTP Test sends mail, so use only your own inbox if testing it. Clarity is stored only. |
| Notifications | `qa@example.com`, threshold `2`, both alerts off | Values persist. An invalid address is rejected. Automatic alerts are not wired. Do not send a newsletter for this test. |
| Ads | Header slot on, photo `/brand/logo-light.svg`, link `https://example.com/` | Header displays the logo and opens the test link. Disable the slot afterward. Repeat for the footer and both article slots. The sidebar appears below the article on mobile. ads.txt is stored only. |

## Publishing split

Use **Category and Tag** to select the categories included in rotation. Category Mix text does not set quotas. Check the daily targets in the tracker before running automation. These are targets, not guaranteed output.

| Included categories | Daily target | Expected split |
| --- | --- | --- |
| Seven core topics only | 200 | Four at 29 and three at 28 |
| Nine enabled defaults | 200 | Two at 23 and seven at 22 |
| All 18 built-in parents | 200 | Two at 12 and sixteen at 11 |
| All 18 built-in parents | 216 | Twelve each |
| Team Sports and Combat Sports only | 200 | 100 each, with 20 per child when all five children of each are enabled |

In **Category and Tag ? Add or edit categories**, expand Subcategories to manage the child list. Pausing a child hides that filter and stops future scheduling. Previous articles still appear under their parent. Save changes and verify the public parent dropdown order. Open All Categories and find Cricket, Football, Basketball, Hockey and Volleyball nested under Team Sports. Select Cricket and verify the feed contains only matching articles.

At first startup, back up the database before deployment. The automatic migration combines known legacy sports names and assigns unambiguous titles to children. Review other legacy names under **Merge existing categories**. Queue a destination and save. Verify that old article URLs still open.

## Admin → Generate

Select **Save as draft** before submitting. Use one matching category and brief at a time. Generation consumes provider quota. For news, check sources and dates. For each draft, check the category, image relevance and photo credit. A related repeat is acceptable when no fresh match is available.

| Category | Sample brief |
| --- | --- |
| Game News | Summarize the latest verified gaming industry announcement with its date and source. |
| Releases | Cover a confirmed upcoming PC game release and supported platforms. |
| Updates | Explain the latest official Minecraft patch notes for players. |
| Guides & Tips | Explain how beginners can improve their racing game cornering. |
| Esports | Report the latest verified professional Rocket League tournament result. |
| Indian Gaming | Cover an announced esports tournament in India using the organizer's schedule. |
| Game Profiles | Profile the history and gameplay of Tetris. |
| Team Sports | Explain cricket scoring with a sample over. |
| Combat Sports | Explain the scoring rules of Olympic judo. |
| Board, Tile & Strategy Games | Explain Go territory scoring with a beginner example. |
| Indigenous, Folk & Traditional Games | Explain kabaddi raids and scoring in India. |
| Racquet Sports | Explain badminton doubles service rotation. |
| Target & Precision Sports | Explain curling strategy and scoring in the final end. |
| Mind Sports & Tabletop Games | Explain chess stalemate with an example. |
| Winter & Ice Sports | Explain ice hockey line changes. |
| Water & Aquatic Sports | Compare freestyle and backstroke swimming events. |
| Extreme & Adventure Sports | Explain competitive skateboarding park scoring. |
| Athletic & Gymnastic Disciplines | Explain artistic gymnastics floor exercise scoring. |

Run the local database tests with `python -m unittest test_editorial_admin`. They do not generate articles or email subscribers.
