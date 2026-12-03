// Page content for the five platform downloader pages (YouTube, Facebook, Instagram, TikTok, X / Twitter).
// Source: VideoDownloaderZ SEO Landing Page Content Pack. Edit the text here; app/[slug]/page.tsx renders it.
// SEO title / meta description set in Admin > SEO still win over the defaults below.
export type Section = { h: string; p?: string; ul?: string[] };
export type ToolContent = {
  h1: string;
  seoTitle: string;
  metaDescription: string;
  lead: string; // short line under the H1
  intro: string; // Introduction paragraph
  steps: string[];
  sections: Section[];
  faqs: { q: string; a: string }[];
  responsible: Section;
};

export const toolContent: Record<string, ToolContent> = {
  "youtube-downloader": {
    h1: "YouTube Video Downloader",
    seoTitle: "YouTube Video Downloader – Save Supported Videos | VideoDownloaderZ",
    metaDescription: "Use VideoDownloaderZ to check download options for supported YouTube links. Follow simple steps, review available formats and save content when you have permission.",
    lead: "Paste a YouTube video link, check it and save the video when you have permission.",
    intro: "Need a convenient way to save a YouTube video for offline access? The VideoDownloaderZ YouTube Video Downloader gives you a simple place to submit an eligible video link and review the options made available by the service. You do not need to install a separate desktop downloader to use the web page. Paste a link, check the result and follow the available on-screen instructions. Availability can vary by video, region, source and platform restrictions.",
    steps: [
      "Open YouTube and navigate to the video you are allowed to save.",
      "Select Share and choose Copy link, or copy the video URL from your browser’s address bar.",
      "Open the VideoDownloaderZ YouTube Video Downloader page.",
      "Paste the link into the input field and select Check link.",
      "Wait for the tool to check the link. If supported options appear, review the format, quality and file details shown.",
      "Choose an available option and follow your browser’s prompts to save the file.",
    ],
    sections: [
      { h: "Check the link before submitting", p: "Use the original YouTube video URL rather than a search-results page, channel page or playlist page. If the link contains extra tracking parameters, try copying it again with YouTube’s Share option.", ul: ["Make sure the video is still available to view.", "Check for typing mistakes or missing characters in the URL.", "Not every video, Short, live stream or playlist is supported."] },
      { h: "Video quality and file formats", p: "The options shown by the downloader depend on the source and on what the service can legitimately access. A video’s original quality does not guarantee that every resolution or format will be available. Larger files may take longer to process and save.", ul: ["Choose from the resolutions and formats actually displayed for your video.", "Check the file size and available storage before saving."] },
      { h: "Use the tool on different devices", p: "VideoDownloaderZ works in your web browser on desktop and mobile. On phones, the final save location and download prompt can differ by browser and operating system.", ul: ["On a computer, check the browser’s downloads list or default download folder.", "On a phone, check the browser download manager or the device’s Files app.", "If the browser blocks a download, review its download permissions and available storage."] },
      { h: "When a YouTube link does not work", p: "A failed result does not always mean the URL is wrong. The video may be unavailable, restricted, unsupported by the current source, or temporarily inaccessible.", ul: ["Copy the URL again from the video’s Share menu.", "Refresh the page and retry once after checking your network connection.", "Try another eligible public video to find out whether the issue is specific to one link.", "If the problem continues, use the contact page to tell us about it."] },
    ],
    faqs: [
      { q: "Can I use the YouTube downloader without installing software?", a: "Yes. The VideoDownloaderZ page is browser-based, so you can submit an eligible link from a supported browser without installing a separate downloader application. Actual download availability depends on the service and the source." },
      { q: "Can I download YouTube Shorts?", a: "You can submit a Shorts URL. It will work if the downloader supports that link and the content is publicly accessible." },
      { q: "Can I choose the video resolution?", a: "Choose from the resolution options displayed for that specific result. Available quality can vary, and a particular resolution is not guaranteed for every video." },
      { q: "Why is my YouTube URL not supported?", a: "The URL may be incomplete, the video may have been removed or restricted, or the source may not support that item. Copy the link again and check whether the video is publicly accessible." },
      { q: "Can VideoDownloaderZ access private or members-only videos?", a: "No. VideoDownloaderZ does not bypass private access, paid memberships, sign-in requirements, DRM or other access controls." },
      { q: "Is VideoDownloaderZ affiliated with YouTube?", a: "No. VideoDownloaderZ is an independent service and is not affiliated with, endorsed by or sponsored by YouTube or Google." },
    ],
    responsible: { h: "Save content responsibly", p: "Only save content when you own it, have permission from the rights holder, or have another lawful basis. Respect creators’ rights, YouTube’s terms and applicable laws. VideoDownloaderZ must not be used to bypass access controls or copy content unlawfully." },
  },

  "facebook-downloader": {
    h1: "Facebook Video Downloader",
    seoTitle: "Facebook Video Downloader – Save Supported Videos | VideoDownloaderZ",
    metaDescription: "Submit an eligible Facebook video link with VideoDownloaderZ. Check supported results, review available quality options and follow simple saving instructions.",
    lead: "Paste a Facebook video link, check it and review the options available for saving.",
    intro: "Found a Facebook video you want to keep for later? VideoDownloaderZ helps you submit an eligible Facebook video URL and check whether the service can provide a downloadable result. The page is designed around a straightforward link-based workflow: copy the post link, paste it into the tool and review the options that appear. A link being visible on Facebook does not automatically mean it can be downloaded; privacy settings, post availability and source limitations can affect the result.",
    steps: [
      "Open Facebook and find the video post you are permitted to save.",
      "Open the post’s Share menu and select Copy link. Menu wording may vary by app version.",
      "Go to the VideoDownloaderZ Facebook Video Downloader page.",
      "Paste the copied post URL into the input field.",
      "Select Check link and allow the tool to check the link.",
      "If a supported result appears, review the available options and follow the on-screen steps to save it.",
    ],
    sections: [
      { h: "Facebook videos, Reels and post links", p: "Facebook uses different post and video URL formats. Copy the link from the specific video or Reel rather than copying a profile, page or general feed URL.", ul: ["Use the Share option on the exact video post.", "Check that the post can be viewed without special permissions.", "Not every Reel, group post, embedded video or live broadcast is supported."] },
      { h: "Public availability and privacy", p: "A video may be visible to one account but unavailable to another because of audience settings, group membership, age or regional restrictions. VideoDownloaderZ only processes content that is publicly accessible and never asks for or bypasses private account access.", ul: ["Private profiles and restricted groups are not supported.", "Deleted, expired or moderated posts may no longer be available.", "We never ask for your Facebook password, session cookies or authentication tokens."] },
      { h: "Quality and saving options", p: "The available quality is determined by the source and the options returned for the particular video. Check the details displayed before saving.", ul: ["Select only from the options shown by the tool.", "Allow enough storage space for the file.", "On mobile, use the browser’s download manager or Files app to locate saved content."] },
      { h: "Fix common Facebook link problems", p: "If a Facebook link fails, first confirm that it points to the video post itself. Some links redirect through sharing or tracking pages, and some posts cannot be accessed by external services.", ul: ["Copy the link again from the post’s Share menu.", "Confirm the post is still available and viewable to the public.", "Try a different eligible public video to check whether the issue is specific to one post.", "If the page reports an unsupported link, the post type or its privacy setting is not supported."] },
    ],
    faqs: [
      { q: "How do I copy a Facebook video link?", a: "Open the video post, select Share and choose Copy link. Paste that URL into the VideoDownloaderZ input field." },
      { q: "Does the tool support Facebook Reels?", a: "Reel links can be submitted. They work when the URL type is supported and the content is publicly accessible." },
      { q: "Can I download a video from a private Facebook group?", a: "No. VideoDownloaderZ does not bypass group membership, private audience settings or login restrictions. Use only content you are authorized to save." },
      { q: "Why does a Facebook link show an error?", a: "The URL may point to a redirect rather than the video, the post may have been removed or restricted, or the source may not support it. Copy the link again and retry." },
      { q: "Can I use the Facebook downloader on my phone?", a: "Yes, you can open the website in a mobile browser. The final save process and download location depend on your browser and device." },
      { q: "Is VideoDownloaderZ affiliated with Facebook or Meta?", a: "No. VideoDownloaderZ is an independent service and is not affiliated with, endorsed by or sponsored by Meta or Facebook." },
    ],
    responsible: { h: "Respect privacy and creator rights", p: "Save only videos you own, have permission to save, or are otherwise legally allowed to use. Do not redistribute someone else’s content without the necessary rights. Respect Facebook’s terms and the privacy choices made by the original poster." },
  },

  "tiktok-downloader": {
    h1: "TikTok Video Downloader",
    seoTitle: "TikTok Video Downloader – Save Supported Videos | VideoDownloaderZ",
    metaDescription: "Check download options for eligible TikTok video links with VideoDownloaderZ. Copy a video URL, submit it and review the options supported for that post.",
    lead: "Copy a TikTok video link, paste it here and review the options available for that post.",
    intro: "Want to keep a TikTok video available for later viewing? The VideoDownloaderZ TikTok Video Downloader lets you submit an eligible TikTok video link and check whether a supported result is available. The process starts with the video’s share link, so you can use the page from a browser without installing a separate downloader. Results can vary with the creator’s settings, regional availability, source access and the capabilities of the tool.",
    steps: [
      "Open TikTok and navigate to the video you are allowed to save.",
      "Tap Share and select Copy link.",
      "Open the VideoDownloaderZ TikTok Video Downloader page in your browser.",
      "Paste the copied TikTok URL into the input box.",
      "Select Check link and wait for the link check.",
      "Review the options returned for that video and follow the on-screen instructions.",
    ],
    sections: [
      { h: "Use the original TikTok video link", p: "A direct video link works better than a creator profile, hashtag, sound or search URL. Copy the link from the Share menu on the individual video. If TikTok changes its URL format, the downloader may need an update before the new links are supported.", ul: ["Submit the URL for the specific video, not the creator’s profile.", "Check that the video has not been deleted or made unavailable.", "Try copying the link again if the submitted URL looks incomplete."] },
      { h: "Watermarks, attribution and creator settings", p: "VideoDownloaderZ is not a watermark remover. Where the source provides attribution it is kept, and restrictions chosen by the creator or platform are not bypassed.", ul: ["Only the options actually displayed for a video are available.", "Private videos cannot be retrieved.", "Do not remove attribution or present another creator’s work as your own."] },
      { h: "Video quality and device support", p: "The source determines which quality and file options can be offered. The same resolution may not be available for every TikTok video. Use a current mobile or desktop browser.", ul: ["Review the returned quality and format before saving.", "On Android, check the browser’s downloads list or Files app.", "On iPhone, check the browser download manager and the Files app."] },
      { h: "Troubleshooting TikTok downloads", p: "A video may fail because its link is malformed, the post is no longer public, the source is temporarily unavailable or the downloader does not yet support that URL type.", ul: ["Copy the link again from TikTok’s Share menu.", "Check whether the video opens normally in TikTok or a browser.", "Retry after checking your internet connection.", "If only one video fails, it may be a post-specific limitation rather than a general tool problem."] },
    ],
    faqs: [
      { q: "How do I copy a TikTok video link?", a: "Open the video, tap Share and choose Copy link. Paste the copied URL into the VideoDownloaderZ TikTok downloader." },
      { q: "Can I use VideoDownloaderZ on Android?", a: "Yes. Open the page in a supported Android browser and submit an eligible video URL. The location and handling of saved files depend on the browser and device settings." },
      { q: "Does it work on iPhone?", a: "Yes, you can access the page through a supported iPhone browser. Follow the browser’s download prompt and check the Files app for the saved item." },
      { q: "Can I download private TikTok videos?", a: "No. The tool does not bypass private account settings, login requirements or other access restrictions." },
      { q: "Can every TikTok video be downloaded without a watermark?", a: "No. Options depend on the source and creator settings, and VideoDownloaderZ does not promise watermark removal." },
      { q: "Why is my TikTok link not working?", a: "The video may be private, deleted, restricted or unsupported, or the URL may have been copied incorrectly. Copy the link again and retry with an eligible public video." },
      { q: "Is VideoDownloaderZ affiliated with TikTok?", a: "No. VideoDownloaderZ is an independent service and is not affiliated with, endorsed by or sponsored by TikTok or ByteDance." },
    ],
    responsible: { h: "Download with respect for creators", p: "Creators own rights in the content they publish. Save a video only when you have permission or another lawful basis, and respect privacy, attribution and TikTok’s terms. Do not use the service to bypass restrictions." },
  },

  "instagram-downloader": {
    h1: "Instagram Video Downloader",
    seoTitle: "Instagram Video Downloader – Save Reels & Videos | VideoDownloaderZ",
    metaDescription: "Submit an eligible Instagram Reel or video link with VideoDownloaderZ. Check available options and follow simple steps to save content you are allowed to use.",
    lead: "Copy an Instagram Reel or video link, paste it here and check the available options.",
    intro: "Need to save an Instagram video for later? VideoDownloaderZ provides a simple way to submit an eligible Instagram video URL and check whether a supported download option is available. You can start by copying the link from the Reel or video post and pasting it into the page. Whether a result is available depends on the post’s visibility, Instagram’s access rules and the downloader’s current source support.",
    steps: [
      "Open Instagram and find the Reel or video post you are allowed to save.",
      "Tap the Share icon or the post menu and choose Copy link.",
      "Visit the VideoDownloaderZ Instagram Video Downloader page.",
      "Paste the copied URL into the input field.",
      "Select Check link and wait for the tool to check the link.",
      "If supported options appear, review them and follow the instructions to save the file.",
    ],
    sections: [
      { h: "Reels and video post links", p: "Instagram content appears in several formats, and not every URL type behaves the same way. Copy the link from the individual Reel or video post. Profile URLs, hashtag pages, carousels and embedded posts may not be supported.", ul: ["Use the Share menu on the exact post.", "Confirm that the post is still available.", "If one link type fails, try the direct link of the Reel or video post."] },
      { h: "Stories and other temporary content", p: "Stories expire and can have audience restrictions. Private or close-friends content is never accessed by bypassing privacy controls.", ul: ["Private profiles are not supported.", "We never ask for your Instagram password, cookies or session tokens.", "When a content type is not supported, the tool tells you so."] },
      { h: "Quality and saving files", p: "The available resolution and format depend on the original media and the supported source. A particular HD resolution or file type is not guaranteed unless it appears in the actual result. Mobile browsers may save files to different locations.", ul: ["Review the options shown for each post.", "Check available device storage before saving.", "Use the browser’s download manager or Files app to locate the file."] },
      { h: "Solve common Instagram downloader errors", p: "An Instagram URL can fail when the post is private, removed, age-restricted, region-restricted or unsupported. It can also fail if the link was copied incorrectly or the source is temporarily unavailable.", ul: ["Copy the link again from the post’s Share menu.", "Check whether the post opens normally for you.", "Try another eligible public Reel or video post.", "If the issue persists, use the contact page to report a technical problem."] },
    ],
    faqs: [
      { q: "How do I download an Instagram Reel?", a: "Open the Reel, tap Share and choose Copy link. Paste the URL into VideoDownloaderZ and review the options returned for that post." },
      { q: "Can I download Instagram videos without an app?", a: "Yes. The VideoDownloaderZ tool is accessed through a browser, so a separate downloader app is not required to submit a supported link. Saving behavior depends on the browser and device." },
      { q: "Does it support Instagram Stories?", a: "Story support depends on the content’s availability and permissions. Private, expired or restricted Stories are not supported." },
      { q: "Can I download videos from a private Instagram account?", a: "No. VideoDownloaderZ does not bypass private profile settings, login requirements or other access restrictions." },
      { q: "Why is my Instagram link not working?", a: "The post may be private, removed, restricted or unsupported. Copy the original post link again and check that it is still accessible." },
      { q: "Can I use the tool on Android and iPhone?", a: "Yes, you can open the website in a mobile browser. The exact save prompt and file location depend on the operating system and browser." },
      { q: "Is VideoDownloaderZ affiliated with Instagram or Meta?", a: "No. VideoDownloaderZ is an independent service and is not affiliated with, endorsed by or sponsored by Instagram or Meta." },
    ],
    responsible: { h: "Respect privacy and ownership", p: "Only save Instagram content you own, have permission to save, or are otherwise legally allowed to use. Do not redistribute or commercially use another person’s content without the necessary rights. Respect creator attribution, privacy and Instagram’s terms." },
  },

  "twitter-downloader": {
    h1: "Twitter / X Video Downloader",
    seoTitle: "Twitter (X) Video Downloader – Save Supported Videos | VideoDownloaderZ",
    metaDescription: "Use VideoDownloaderZ to check download options for eligible videos shared on X, formerly Twitter. Submit a post link and review supported results.",
    lead: "Copy the link of an X (Twitter) post with a video, paste it here and review the results.",
    intro: "Seen a video on X that you want to keep for later? VideoDownloaderZ lets you submit an eligible X post URL and check whether a supported video result is available. The page uses a simple link-based process: copy the link to the post, paste it into the downloader and review the options returned. A post may be unavailable because it was deleted, protected, restricted or not supported by the current source.",
    steps: [
      "Open X (formerly Twitter) and find the post containing the video you are allowed to save.",
      "Use the post’s Share option and select Copy link.",
      "Open the VideoDownloaderZ Twitter / X Video Downloader page.",
      "Paste the post URL into the input field.",
      "Select Check link and wait for the tool to check the post.",
      "If a supported result is returned, review the available options and follow the on-screen steps.",
    ],
    sections: [
      { h: "Twitter and X links", p: "Twitter rebranded as X, but you may still have links from both twitter.com and x.com. A link to a profile, reply thread or general timeline is not the same as a direct post containing a video.", ul: ["Copy the URL from the individual post.", "Both twitter.com and x.com post links can be submitted.", "Not every post, embedded player or live broadcast is supported."] },
      { h: "Public posts and protected accounts", p: "Post visibility can depend on account protection, login state, region and other platform controls. VideoDownloaderZ does not bypass protected-account settings, sign-in requirements or other access controls. A post that you can view while logged in may not be accessible to an external source.", ul: ["Only posts that are publicly accessible are supported.", "We never ask for your passwords, cookies or account tokens.", "Deleted, suspended or restricted posts may not be available."] },
      { h: "Available video quality", p: "The video options depend on what the source returns for that post. Quality, resolution and file format can vary, and HD is not available for every video.", ul: ["Review the available result before selecting a file.", "Check file size and device storage.", "Use the browser’s download manager to find the saved file."] },
      { h: "Troubleshooting X video links", p: "If a post link fails, check that it is a direct post URL and that the post remains publicly accessible. X may change page behavior or URL patterns, which can affect support for some links.", ul: ["Copy the post link again using Share.", "Check whether the post opens in a browser.", "Try another eligible public video post.", "If a URL pattern or post type is unsupported, the tool shows a message explaining it."] },
    ],
    faqs: [
      { q: "How do I copy a video link from X?", a: "Open the post containing the video, select Share and choose Copy link. Paste the post URL into VideoDownloaderZ." },
      { q: "Does the tool support old Twitter links?", a: "Links from twitter.com and x.com can both be submitted, as long as they point to a single public post that contains a video." },
      { q: "Can I download videos from protected X accounts?", a: "No. VideoDownloaderZ does not bypass protected-account settings, login requirements or other access controls." },
      { q: "Why does an X video link show an error?", a: "The post may be deleted, restricted, protected or unsupported. The URL may also be incomplete. Copy the link again and check that the post is accessible." },
      { q: "Can I download X videos on a phone?", a: "Yes. Open VideoDownloaderZ in a supported mobile browser and submit an eligible post link. The browser and operating system determine how the file is saved." },
      { q: "Can I select HD quality?", a: "Only quality options displayed for that particular result can be selected. HD availability depends on the source." },
      { q: "Is VideoDownloaderZ affiliated with X or Twitter?", a: "No. VideoDownloaderZ is an independent service and is not affiliated with, endorsed by or sponsored by X Corp." },
    ],
    responsible: { h: "Save and share responsibly", p: "Only save videos that you own, have permission to download, or are otherwise legally allowed to use. Respect creators’ rights, privacy and X’s terms. Do not use the tool to bypass protected posts or other access restrictions." },
  },
};

// Order and labels for the "Explore other downloaders" links on each of the five pages.
export const exploreLinks: { slug: string; label: string }[] = [
  { slug: "youtube-downloader", label: "YouTube Video Downloader" },
  { slug: "facebook-downloader", label: "Facebook Video Downloader" },
  { slug: "tiktok-downloader", label: "TikTok Video Downloader" },
  { slug: "instagram-downloader", label: "Instagram Video Downloader" },
  { slug: "twitter-downloader", label: "X Video Downloader" },
];

