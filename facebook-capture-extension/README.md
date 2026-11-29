# LDD Facebook Lead Capture

A user-assisted Facebook lead review extension for Brave/Chromium. It captures text that the user selects, tries to identify the permalink of the post containing that text, suggests a category, drafts an LDD-specific comment, and exports reviewed leads to the LDD website.

## Install in Brave

1. Download and extract the ZIP for this feature branch.
2. Open `brave://extensions`.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select the `facebook-capture-extension` folder.
5. Open or refresh Facebook, select text from a post, then open the extension.

## Extension workflow

1. Select the relevant text in a Facebook post and press **Capture nội dung đang chọn**.
2. The extension looks for a post permalink inside the selected post card. Check the URL carefully. If the field is blank, open the individual post and paste its permalink yourself; do not use the group feed URL.
3. Choose or correct the demand category. Enter any extra LDD information in the promo-details field.
4. Optionally choose a promotional image. The extension resizes/compresses it before saving to reduce local storage use.
5. Press **Soạn gợi ý bình luận**. The draft includes LDD's strengths, the self-study website, and Zalo **0988007529**. Edit the wording so it is relevant and appropriate for that post.
6. Save the lead. You can reopen it to edit, mark it approved for your own review tracking, or delete it. Approval does not publish anything to Facebook.
7. Choose **Xuất cho website LDD** to generate a JSON bundle for the teacher website. **Sao lưu JSON** is a separate full backup of the local extension queue.

## Import and compose on the LDD website

1. Sign in to [lddenglish.page](https://lddenglish.page/) with the teacher account.
2. Open **Dò bài trong hội nhóm** → **Bài tiềm năng**.
3. In **Nhập hàng từ extension**, select `ldd-facebook-leads-import.json` and import it.
4. The website checks duplicate post links and similar post text, then reports how many leads and images it accepted.
5. An imported lead shows its saved draft comment and an **Xem ảnh quảng bá đã nhập** preview action.
6. Choose **Duyệt & soạn bình luận**. The composer opens with the post link, post text, imported draft comment, and its imported promotional image selected. You can edit the text and download the selected image from the composer before attaching it manually on Facebook.

### Image and sync behavior

- Promotional images in the import bundle are deduplicated so the same image is included only once.
- The website stores imported image files in IndexedDB on the current browser/device. Image bytes are not sent to Supabase; the cloud-synced lead record keeps only a local image reference.
- The browser-local image cache retains the latest 30 imported images. To move to another browser/device, keep the JSON export and import it there again.
- The website importer accepts JSON files up to 20 MB and no more than 200 lead records per import. Split larger exports into separate files.
- Facebook still requires you to attach the image in the post composer yourself. The extension and website do not silently publish comments or upload attachments.

## Current limits

- This is not an automatic group crawler. It captures only text you explicitly select and does not collect posts in the background.
- Classification and comment drafts are local keyword/template logic, not output from a connected AI model.
- There is no automated comment publishing. Review the group rules and the original post, then manually post only when appropriate.
- Facebook's Groups API was deprecated and removed in 2024. The supported Pages comment API is permission-scoped to Page-managed objects; it is not a general API for commenting on arbitrary group posts. See Meta's [Groups API changelog](https://developers.facebook.com/docs/graph-api/changelog/version19.0/) and [Object Comments API](https://developers.facebook.com/docs/graph-api/reference/object/comments/).
- Avoid copying sensitive personal details from posts. Respect group rules, privacy, and Meta's platform policies.

## Testing note

The extension scripts and website scripts in this branch have passed JavaScript syntax checks. The flow has not yet been runtime-tested in Brave or against a live Facebook post, so verify the selected post permalink and imported image on the first run.
