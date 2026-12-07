-- Replaces the About, Privacy Policy and Terms content with the new copy and sets each page's SEO title and meta description.
-- Run once in the Supabase SQL editor. It overwrites the three pages' content, so re-running is safe but discards later edits.
-- It does NOT change page status: publish each page in Admin > Pages once you have checked it (drafts are not shown on the site).
-- The page heading shows "Last updated" from the row's updated_at automatically.

update public.pages set title = 'About VideoDownloaderZ – Making Online Video Tools Simple and Accessible', content = $p$<p>Welcome to <strong>VideoDownloaderZ</strong>, an online platform that brings together video tools for popular social media platforms and video-sharing websites. Our goal is to make it easier to find the right tool for working with supported online video without hopping between websites.</p>
<p>Whether you need a YouTube video downloader, Facebook video downloader, Instagram Reels tool, TikTok downloader or a video to MP3 converter, VideoDownloaderZ gives you one place to start. Our <a href="/tools">All Tools page</a> lists every tool.</p>
<p>We believe useful online tools should be straightforward and easy to understand, so each platform and task has its own dedicated page.</p>
<h2>Our Mission</h2>
<p>Our mission is to make online video tools easier to discover and use. The internet holds a huge amount of video across social networks, entertainment sites, educational platforms and video-sharing services, but finding a suitable tool for a particular platform can be inconvenient. We bring multiple utilities together in one place.</p>
<p>We focus on:</p>
<ul><li>Providing dedicated tools for popular video platforms.</li><li>Making video-related tasks easier to understand.</li><li>Offering a straightforward, user-friendly interface.</li><li>Working in common web browsers with nothing to install.</li><li>Helping you find video and audio conversion utilities.</li><li>Encouraging responsible use of online media.</li></ul>
<h2>What Is VideoDownloaderZ?</h2>
<p>VideoDownloaderZ is an online collection of video downloader and media tools for working with supported video links. Instead of visiting several websites, you can pick a tool based on your needs. Each tool has its own page explaining its purpose, supported links, available options and instructions.</p>
<p>Our platform includes tools for:</p>
<ul><li><a href="/youtube-downloader">YouTube videos</a></li><li><a href="/facebook-downloader">Facebook videos</a></li><li><a href="/instagram-downloader">Instagram videos and Reels</a></li><li><a href="/tiktok-downloader">TikTok videos</a></li><li><a href="/twitter-downloader">Twitter (X) videos</a></li><li><a href="/pinterest-downloader">Pinterest video Pins</a></li><li><a href="/vimeo-downloader">Vimeo videos</a></li><li><a href="/dailymotion-downloader">Dailymotion videos</a></li><li><a href="/reddit-downloader">Reddit videos</a></li><li><a href="/threads-downloader">Threads videos</a></li><li><a href="/linkedin-downloader">LinkedIn videos</a></li><li><a href="/video-to-mp3">Video to MP3 conversion</a></li><li><a href="/authorized-video-downloader">Authorized video downloads</a></li></ul>
<h2>Our Online Video Tools</h2>
<h3>Social Media Video Tools</h3>
<p>Social platforms hold educational content, creative clips, entertainment and useful posts. We provide dedicated tools for public links from Facebook, Instagram, TikTok, Pinterest, Reddit, Threads, LinkedIn and X.</p>
<h3>YouTube Video Tool</h3>
<p>Our <a href="/youtube-downloader">YouTube Downloader</a> is a dedicated place to check public YouTube video links and the options available for them.</p>
<h3>Video to MP3 Converter</h3>
<p>Sometimes you need the audio rather than the video. The <a href="/video-to-mp3">Video to MP3 Converter</a> turns a video or audio file from your device into an MP3 right in your browser, so the file is not uploaded to our servers.</p>
<h3>Authorized Video Downloader</h3>
<p>The <a href="/authorized-video-downloader">Authorized Video Downloader</a> is for media you own or have permission to download, such as Internet Archive and Wikimedia Commons items and direct media links. We ask you to respect copyright, content ownership and the original platform's terms.</p>
<h2>Why Choose VideoDownloaderZ?</h2>
<h3>Multiple Tools in One Place</h3>
<p>Explore different video tools through one website instead of searching for a separate utility for every platform.</p>
<h3>Simple User Experience</h3>
<p>Choose a tool, paste a supported link and follow the instructions on the page.</p>
<h3>Dedicated Platform Pages</h3>
<p>Platforms use different link formats and have different restrictions. Each tool page gives information relevant to its platform.</p>
<h3>Browser-Based Access</h3>
<p>Use VideoDownloaderZ from a modern browser on a computer, tablet or phone. Exact behaviour depends on the tool and your device.</p>
<h3>Convenient Video Utilities</h3>
<p>From platform tools to audio conversion, different media tasks sit together in one accessible place.</p>
<h2>Our Commitment to Responsible Use</h2>
<p>Not every video online is free to download, copy, share or reuse. Copyright, content ownership, privacy rights and platform terms must always be respected. When using VideoDownloaderZ, please:</p>
<ul><li>Download only content you own or have permission to use.</li><li>Respect creators' intellectual property rights.</li><li>Follow the terms of the original platform.</li><li>Avoid accessing private or restricted content without authorization.</li><li>Never try to bypass DRM or other access restrictions.</li><li>Respect the licences attached to public-domain and openly licensed media.</li></ul>
<p>VideoDownloaderZ does not encourage copyright infringement or unauthorized distribution of protected content. You can read more in our <a href="/terms">Terms and Conditions</a> and <a href="/copyright-policy">Copyright Policy</a>.</p>
<h2>Our Vision for the Future</h2>
<p>We want to keep improving VideoDownloaderZ by making our tools easier to navigate, better explained and more convenient to use. Our focus is usability, accessibility, clear instructions and responsible technology, and we will keep updating the site as platforms and user needs change.</p>
<h2>Get in Touch</h2>
<p>We value feedback. If you have a question, suggestion, technical issue or concern, please visit our <a href="/contact">Contact page</a>.</p>
<p><strong>VideoDownloaderZ – Download · Convert · Enjoy.</strong></p>$p$ where slug = 'about';

update public.pages set title = 'Privacy Policy', content = $p$<p>At <strong>VideoDownloaderZ</strong>, accessible at https://videodownloaderz.com/, we respect your privacy. This policy explains what information may be collected, how it is used and what choices you have when you visit our website, use our tools or contact us. Please read it together with our <a href="/terms">Terms and Conditions</a>.</p>
<h2>1. Information We May Collect</h2>
<h3>1.1 Information You Provide</h3>
<p>You may give us information when you contact us through the website, send a question or suggestion, or create an account. This can include your name, email address, the subject and text of your message and, for an account, your email address and password (stored in protected form). Please avoid including sensitive personal information in messages unless it is needed for your request.</p>
<h3>1.2 Information Collected Automatically</h3>
<p>When you visit, we record the page you viewed, the tool used and the time. To count visitors without following individuals, we create a hashed identifier from technical details such as your IP address and browser. It is not used to identify you personally. Our hosting and service providers may also process technical data such as IP address, browser type, device and operating system, referring page and error information to keep the site secure and working.</p>
<h3>1.3 Links Submitted Through Our Tools</h3>
<p>When you check a link in a downloader tool, the link is sent to our server so it can be validated and passed to the relevant platform or a public download service to see what is available. We do not use these links to build profiles of you. Please do not submit private, confidential or sensitive links unless you have the right to use them.</p>
<p>VideoDownloaderZ does not host or store videos from other platforms; files are passed from their source to your device. The <a href="/video-to-mp3">Video to MP3 Converter</a> works inside your browser, and the file you choose is not uploaded to our servers.</p>
<h2>2. How We Use Information</h2>
<ul><li>To operate and maintain VideoDownloaderZ and provide its tools.</li><li>To reply to questions and support requests.</li><li>To improve navigation and usability.</li><li>To find technical errors and performance problems.</li><li>To protect the website against spam, abuse and unauthorized activity.</li><li>To understand general traffic and which tools are useful.</li><li>To comply with legal obligations.</li></ul>
<p>We do not sell your personal information.</p>
<h2>3. Cookies and Similar Technologies</h2>
<p>Cookies are small text files stored on your device. We and our providers may use:</p>
<ul><li><strong>Essential cookies</strong> that keep you signed in and support security and basic features.</li><li><strong>Analytics technologies</strong> such as Google Tag Manager and, where enabled, Google Analytics, to understand how visitors use the site.</li><li><strong>Advertising cookies</strong> if advertising is enabled. Google AdSense may use cookies to show and measure ads, and you can manage ad personalisation in your Google settings.</li></ul>
<p>You can manage or block cookies in your browser settings, though some features may stop working. Where the law requires it, we will ask for consent before using non-essential cookies.</p>
<h2>4. Third-Party Services</h2>
<p>We use third-party services to run the site. Depending on what is enabled, these include hosting and database providers (such as Supabase), analytics and tag management (Google), advertising (Google AdSense), spam protection (Cloudflare Turnstile) and public download services used by some tools. They process information under their own privacy policies, and we do not control their practices.</p>
<h2>5. Third-Party Platforms and External Links</h2>
<p>Our tools relate to platforms such as YouTube, Facebook, Instagram, TikTok, X, Pinterest, Vimeo, Dailymotion, Reddit, Threads and LinkedIn. These platforms operate independently with their own privacy policies and terms. If a video can't be downloaded and is shown in a platform's official player, that platform may set its own cookies. VideoDownloaderZ is not responsible for the privacy practices of third-party platforms or external sites.</p>
<h2>6. Data Retention</h2>
<p>We keep information only as long as reasonably necessary for the purposes described here, taking into account the type of information, why it was collected, security and operational needs, legal obligations and the retention practices of our providers. You can ask us to delete your account or messages at any time (see section 8).</p>
<h2>7. Data Security</h2>
<p>We take reasonable technical and organizational measures to protect information against unauthorized access, misuse, alteration and disclosure. No website or internet transmission can be guaranteed completely secure, so please also protect your own devices and accounts.</p>
<h2>8. Your Privacy Rights</h2>
<p>Depending on where you live, you may have the right to:</p>
<ul><li>Access the personal information we hold about you.</li><li>Ask us to correct inaccurate information.</li><li>Ask us to delete eligible personal information.</li><li>Object to or restrict certain processing.</li><li>Withdraw consent where processing is based on consent.</li><li>Ask how your information is used.</li></ul>
<p>To make a request, use our <a href="/contact">Contact page</a>. We may need to verify your identity first.</p>
<h2>9. Children's Privacy</h2>
<p>VideoDownloaderZ is not directed at children under 13, and we do not knowingly collect personal information from children in violation of applicable law. If you believe a child has given us personal information, please <a href="/contact">contact us</a> so we can review it and take appropriate action.</p>
<h2>10. International Data Processing</h2>
<p>Depending on our hosting and service providers, information may be processed or stored in countries other than where you live. Where required, appropriate safeguards are applied to international transfers.</p>
<h2>11. Changes to This Privacy Policy</h2>
<p>We may update this policy as our website, services, technologies or legal requirements change. The "Last updated" date at the top of the page shows when it last changed. Please check back from time to time.</p>
<h2>12. Contact Us About Privacy</h2>
<p>For questions about this policy or how your information is handled, please use our <a href="/contact">Contact page</a>. We review privacy enquiries and respond as appropriate.</p>
<p><strong>Website:</strong> https://videodownloaderz.com/</p>$p$ where slug = 'privacy-policy';

update public.pages set title = 'Terms and Conditions', content = $p$<p>Welcome to <strong>VideoDownloaderZ</strong>. These Terms and Conditions govern your access to and use of https://videodownloaderz.com/, including its online video tools, features, content and services. By using the site you agree to follow these terms. If you do not agree, please stop using the website.</p>
<h2>1. About VideoDownloaderZ</h2>
<p>VideoDownloaderZ is an online platform with video tools for supported websites and platforms: YouTube, Facebook, Instagram, TikTok, Twitter (X), Pinterest, Vimeo, Dailymotion, Reddit, Threads, LinkedIn, Video to MP3 conversion and authorized video downloads. Availability and behaviour of each tool can depend on technical compatibility, content accessibility and platform restrictions. See <a href="/tools">All Tools</a>.</p>
<h2>2. Acceptance of These Terms</h2>
<p>By using our website, you confirm that you:</p>
<ul><li>Have read and understood these terms.</li><li>Will use the website for lawful purposes.</li><li>Will respect copyright and intellectual property rights.</li><li>Will not misuse or try to disrupt the website.</li><li>Will comply with applicable laws and regulations.</li></ul>
<p>You are responsible for making sure your use of VideoDownloaderZ complies with these terms.</p>
<h2>3. Permitted Use of Our Website</h2>
<p>You may use VideoDownloaderZ for legitimate and lawful purposes, for example:</p>
<ul><li>Working with videos you personally own.</li><li>Downloading content when the copyright owner has given permission.</li><li>Accessing public-domain media where downloading is permitted.</li><li>Working with openly licensed content according to its licence.</li><li>Using supported tools for lawful personal or professional purposes.</li></ul>
<p>You must make sure you have the necessary rights and permissions before downloading, converting, storing or distributing any content.</p>
<h2>4. Copyright and Intellectual Property</h2>
<p>Videos, music, images and other media on third-party platforms may be protected by copyright or other rights. Using a video tool does not give you permission to download, reproduce, distribute, modify or commercially use copyrighted material. You are solely responsible for ensuring your use of downloaded or converted content complies with copyright law.</p>
<p>You must not use VideoDownloaderZ to infringe another person's copyright, distribute copyrighted material without authorization, reproduce protected content without permission, violate intellectual property rights or circumvent DRM or other technical protection measures. We respect the rights of creators and owners; see our <a href="/copyright-policy">Copyright Policy</a> and <a href="/dmca">DMCA Policy</a>.</p>
<h2>5. User Responsibilities</h2>
<p>When using VideoDownloaderZ, you agree that you will:</p>
<ol><li>Use only supported and legally accessible content.</li><li>Get permission where copyright law requires it.</li><li>Respect the privacy and rights of other people.</li><li>Follow the terms of the original platform.</li><li>Not submit malicious links.</li><li>Not use our tools for unlawful activities.</li><li>Not interfere with the site's functionality or security.</li><li>Not use automated methods to abuse or overload our services.</li><li>Not bypass access controls, login restrictions or DRM protections.</li></ol>
<p>You are responsible for the links and content you submit through the website.</p>
<h2>6. Third-Party Platforms</h2>
<p>Our tools work with public links from services such as YouTube, Facebook, Instagram, TikTok, X, Pinterest, Vimeo, Reddit and others. These platforms are independently operated. VideoDownloaderZ is not affiliated with, endorsed by or sponsored by them unless expressly stated. Third-party names, trademarks and logos belong to their owners, and your use of third-party content remains subject to each platform's terms and policies.</p>
<h2>7. Service Availability and Limitations</h2>
<p>We aim to provide useful tools but do not guarantee that every feature will always be available. Services may be affected by temporary technical problems, maintenance, network interruptions, changes to third-party platforms, unsupported formats or links, privacy settings and restricted content, or changes in platform policies. We may modify, suspend, restrict or discontinue any feature when reasonably necessary.</p>
<h2>8. No Guarantee of Compatibility</h2>
<p>Not every link will work with our tools. A link may fail because it is incorrect or incomplete, private or access-restricted, expired or unavailable, unsupported by the chosen tool, restricted by the original platform or technically incompatible. Available features and output options vary by tool.</p>
<h2>9. Prohibited Activities</h2>
<p>You must not use VideoDownloaderZ to:</p>
<ul><li>Violate any law or regulation.</li><li>Infringe copyright or other intellectual property rights.</li><li>Access private content without authorization.</li><li>Circumvent DRM or technological protection measures.</li><li>Distribute harmful software or malicious links.</li><li>Attempt unauthorized access to our systems.</li><li>Reverse engineer or interfere with website security.</li><li>Abuse, overload or disrupt our services.</li><li>Commit fraud, harassment or other harmful activity.</li></ul>
<p>We may restrict access where necessary to protect the website, its users and our infrastructure.</p>
<h2>10. Third-Party Links and Services</h2>
<p>The website may link to external sites or services that we do not operate or control. We are not responsible for their content, availability, security, privacy practices or terms. You access them at your own discretion and risk.</p>
<h2>11. Disclaimer of Warranties</h2>
<p>VideoDownloaderZ is provided on an "as available" basis, subject to applicable law. To the extent permitted by law, we do not warrant that the website will always be available, that every video link will be supported, that tools will run without interruption, that results will meet your expectations, that third-party platforms will stay compatible or that the website will be free from errors. Nothing in these terms excludes warranties or consumer rights that cannot legally be excluded.</p>
<h2>12. Limitation of Liability</h2>
<p>To the maximum extent permitted by law, VideoDownloaderZ and its operators are not liable for indirect, incidental, special, consequential or punitive damages arising from use of, or inability to use, the website. This includes losses linked to unsupported links, third-party platform changes, unauthorized use of content or service interruptions. Nothing in these terms excludes or limits liability where the law does not allow it.</p>
<h2>13. Indemnification</h2>
<p>To the extent permitted by law, you agree to be responsible for claims, losses, liabilities or expenses arising from your unlawful use of VideoDownloaderZ, your breach of these terms or your infringement of another party's rights.</p>
<h2>14. Privacy</h2>
<p>Your use of VideoDownloaderZ is also subject to our <a href="/privacy-policy">Privacy Policy</a>, which explains how information is collected and handled when you visit the site or use our tools.</p>
<h2>15. Changes to These Terms</h2>
<p>We may revise these terms to reflect changes in our website, tools, services or legal requirements. Updated terms are published on this page with a revised "Last updated" date. Continuing to use the website after updated terms take effect means you accept them, where the law permits.</p>
<h2>16. Termination or Restriction of Access</h2>
<p>We may restrict or suspend access to some or all features when necessary to protect our services, comply with legal requirements or deal with misuse, including where a visitor breaks these terms or creates risk for the site or other users.</p>
<h2>17. Governing Law</h2>
<p>These terms are interpreted in accordance with applicable law. Disputes will be handled by the courts or other competent authorities with jurisdiction, subject to mandatory consumer-protection and other legal requirements.</p>
<h2>18. Contact Information</h2>
<p>For questions about these terms, website usage or our tools, please use our <a href="/contact">Contact page</a>.</p>
<p><strong>Website:</strong> https://videodownloaderz.com/</p>
<p>Thank you for using VideoDownloaderZ.</p>$p$ where slug = 'terms';

-- SEO title and meta description for each page (replaces any existing SEO row for these three pages).
delete from public.seo_settings where scope = 'page' and ref_id in (select id from public.pages where slug in ('about','privacy-policy','terms'));
insert into public.seo_settings(scope, ref_id, seo_title, meta_description, target_keyword, secondary_keywords, robots_index, robots_follow)
select 'page', id,
  case slug when 'about' then 'About VideoDownloaderZ – Our Mission & Online Video Tools'
            when 'privacy-policy' then 'Privacy Policy – How VideoDownloaderZ Protects Your Privacy'
            else 'Terms & Conditions – VideoDownloaderZ Website Usage Rules' end,
  case slug when 'about' then 'Learn about VideoDownloaderZ, our online video tools, platform-specific download utilities, and our mission to make video-related tasks simple and accessible.'
            when 'privacy-policy' then 'Read the VideoDownloaderZ Privacy Policy to understand how information may be collected, used, stored, and protected when you use our online video tools.'
            else 'Read VideoDownloaderZ Terms and Conditions covering website usage, online video tools, copyright, intellectual property, user responsibilities, and service limitations.' end,
  case slug when 'about' then 'About VideoDownloaderZ' when 'privacy-policy' then 'VideoDownloaderZ Privacy Policy' else 'VideoDownloaderZ Terms and Conditions' end,
  case slug when 'about' then array['online video tools','video downloader website','free video tools','online video downloader','video conversion tools','social media video tools']
            when 'privacy-policy' then array['online video downloader privacy','data protection policy','website privacy policy','personal information','cookies policy','user privacy']
            else array['video downloader terms of service','online video downloader rules','copyright policy','authorized video downloads','acceptable use policy','website terms'] end,
  true, true
from public.pages where slug in ('about','privacy-policy','terms');
