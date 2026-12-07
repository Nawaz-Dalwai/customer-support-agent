# Answer eval spot-check (20 of 100)

Live Claude Haiku 5.5 answers from the app, graded in a Claude Code session. 10 of these were graded below full marks or flagged; 10 were graded fully correct and picked at random. For each, tick whether you agree with the grade, and add a note if not.

Rubric: correctness 2 = agrees with the expert answer, 1 = partly right or minor error, 0 = wrong. Completeness 2 = covers the expert's key points (that the articles contain), 1 = some, 0 = misses the main point.

## 1. q004 (domains_email)

**Question:** I am inquiring about purchasing the yearly premium plan for $17.00, which includes a free domain for 1 year. However, the voucher does not show up at checkout. Do I need to purchase the plan first and then will the voucher be available to activate?

**Expert answer (WixQA):**

> When you purchase a yearly Premium plan, the free domain voucher is not immediately visible at checkout. Instead, the voucher becomes available after you complete the purchase of the plan. You can then claim the voucher by visiting the [Premium Vouchers page](https://manage.wix.com/account/vouchers?referralAdditionalInfo=%7Btheir) in your Wix account. The voucher is valid for two months from the date of purchase, and you can use it to register a domain for free for one year. If you have already purchased the plan and still do not see the voucher, ensure that you meet all eligibility criteria, such as not having purchased a monthly plan or a domain prior to the plan. If issues persist, you can [contact Wix Customer Care](https://support.wix.com/en/article/contacting-wix-customer-care-for-support) for further assistance.

**App answer****:**

> Here's what the help articles say about the free domain voucher:
> 
> - **It comes with the first purchase of a yearly plan.** Only selected yearly or multi-year Premium plans include the 1 Year Free Domain voucher, and only on the first-time purchase. It isn't included when you renew or upgrade.
> - **You find it after purchasing.** Your vouchers appear in the **Premium Vouchers** section of your account, and the voucher is tied to your purchased plan.
> - **Redeem it soon.** The voucher must be used within 2 months of purchase (another article says 60 days), so check the expiration date in Premium Vouchers.
> - **To use it:** go to **Domains** in your Wix account, click **Buy a Domain** or **Get a New Domain**, search for your domain, choose a registration period, and confirm the voucher is applied in the summary before you submit.
> 
> The articles I have don't say whether the voucher shows at checkout before purchase, so I can't confirm that. If you've already bought the plan and still can't see the voucher, I can pass this to our support team.

**Grade:** correctness **2/2** · completeness **1/2**

**Grader's note:** Says the voucher appears in Premium Vouchers after purchase and must be used within 2 months, but then hedges that it can't confirm the checkout question; eligibility criteria in the expert answer are beyond the articles.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 2. q009 (apps_commerce)

**Question:** How do I block off time slots in a staff schedule for a single staff member.

**Expert answer (WixQA):**

> To block off time slots in a staff schedule for a single staff member using Wix Bookings, you can follow these steps:
> 
> 1. **Using the Wix Dashboard:**
>    - Go to the [Booking Calendar](https://www.wix.com/my-account/site-selector/?buttonText=Open%20Business%20Calendar&title=Select%20a%20Site&autoSelectOnSingleSite=true&actionUrl=https://www.wix.com/dashboard/{{metaSiteId}}/bookings/scheduler/owner/calendar?referralInfo=sidebar) in your site's dashboard.
>    - Click **Add** or select the time slot you wish to block off on the calendar.
>    - Select **Blocked Time**.
>    - Choose the staff member whose time you want to block from the **Staff** drop-down.
>    - Enter a **Title** to explain the reason for the blocked time (optional).
>    - Select a start and end date and time.
>    - Add a note for yourself (optional).
>    - Click **Block**.
> 
> 2. **Using the Wix App:**
>    - Open your site in the Wix app.
>    - Tap **Manage** at the bottom.
>    - Tap **Booking Calendar**.
>    - Tap the **Add** icon.
>    - Select **Blocked time**.
>    - Add a title to your blocked time (optional).
>    - Select a start and end date and time.
>    - Add a note (optional).
>    - Tap **Save**.

**App answer****:**

> You can block off time for a single staff member in your Wix Bookings calendar:
> 
> 1. Go to **Booking Calendar** in your site's dashboard.
> 2. Click **Add**, or click the time slot you want to block on the calendar.
> 3. Select **Blocked Time**.
> 4. Choose the staff member from the **Staff** drop-down.
> 5. (Optional) Enter a **Title** to explain the reason.
> 6. Select a start date and time, and an end date and time.
> 7. (Optional) Add a note for yourself.
> 8. Click **Block**.
> 
> During blocked slots, customers can't book new appointments. Existing appointments aren't affected.
> 
> Source: https://support.wix.com/en/article/wix-bookings-blocking-off-time-in-your-calendar

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Dashboard steps match expert exactly; the Wix app steps in the expert answer aren't in the retrieved chunks.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 3. q031 (payments)

**Question:** My banking information for payouts hasnt been updated for a couple of weeks. I need help with identifying if theres an issue with the verification process for my individual account or if the details were not updated correctly.

**Expert answer (WixQA):**

> The verification process requires you to submit your details for account setup. We review your information and your site's content to ensure that your business complies with our list of prohibited products and services.  
> 
> In addition to meeting the requirements below, the verification process begins once you've accepted the first successful payment to your Wix Payments account.
> 
> Depending on your account type, review the relevant checklist to make sure you're providing the requested information correctly: 
> Individual account
> Make sure you've written your personal information correctly:
> Your first / middle / last name and your date of birth must match those listed in your photo ID. 
> Double check that you've entered your bank account number(s) correctly.
> Enter a physical address to verify your account. PO Boxes are not accepted as a valid address. 
> Upload an address verification document, such as a utility bill, to confirm your address. The document must have been issued within the last 6 months.
> Add your Business Description:
> Enter your Doing Business As name (The operating name of your business)
> Use the dropdown menu to select your Business Type
> Use the text box to add a short description of your products / services
> Upload a color copy of your photo ID and a bank statement to verify your identity.
> 
> Allow 7 business days for the account to be verified. If 7 business days have already passed and you've verified the information is correct and matches your bank account details, contact Wix Customer Care. We will be happy to investigate this issue further.

**App answer** (handed to a person)**:**

> Here's how to narrow down the cause.
> 
> **1. Check whether the update was saved correctly**
> - Go to **Accept Payments** in your site's dashboard.
> - Click **Manage** next to Wix Payments, then **Edit Account Details**.
> - Check the **Bank Details**. The bank account holder's name must match the name on your Wix Payments account, and the account number must be entered correctly.
> - If anything is wrong, correct it and click **Resubmit**.
> 
> **2. Check the individual-account verification checklist**
> - Your first, middle and last name and date of birth must match your photo ID.
> - Your physical address must be entered (PO Boxes aren't accepted), with an address document such as a utility bill issued within the last 6 months.
> - Your Doing Business As name and business description must be filled in.
> - A color copy of your photo ID and a bank statement must be uploaded.
> 
> **3. Know what to expect while it's pending**
> Whenever details change, verification can take up to 7 business days. During this time your account status goes back to Accepting Payments, so you can take payments but can't receive payouts to your bank. If your payouts show as **Failed** in the Payouts dashboard, click the payout to see the reason.
> 
> Since it has been about two weeks, I've passed the conversation to the support team to look into your verification.

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Gives the individual-account checklist and 7-business-day timeline as the expert does, and hands off correctly since two weeks exceeds that window.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 4. q032 (site_editor)

**Question:** Im experiencing unwanted gaps at the bottom of my page when I publish it on the desktop version using the Wix Editor.

**Expert answer (WixQA):**

> If your dynamic item page has a large space or gap at the bottom, it's usually because item pages are different lengths, and the layout was not edited in the shortest item page. To prevent this, design according to the shortest item, in its respective item page, and use strips instead of placing elements "freely" inside the sections.
> How to fix it?
> Design your pages according to the shortest item. This ensures that all pages maintain a consistent layout. Also, use [strips](https://support.wix.com/en/article/wix-editor-adding-and-setting-up-a-strip) to attach elements inside the sections. This makes your design more responsive and avoids large spaces or gaps.

**App answer****:**

> Gaps can show up on the live site in two places, and the fix depends on which one you see:
> 
> **Gap between the page content and the footer**
> - Choose a different preset page design, since some designs cause this.
> - Adjust the page height: click and drag the **Adjust Page Height** icon to remove the space between your content and the footer.
> 
> **Gap below the footer**
> - Change the page background color to match your footer, so the gap looks like part of the footer.
> - Add content to the page so it fills most of the screen.
> - Make the footer taller.
> - Check the **Layers** panel for hidden elements that could be causing the gap.
> 
> If you're not sure which gap you have, tell me where it appears (directly under your last section, or under the footer) and I'll point you to the right fix. You can read more in [Fixing Spacing and Alignment Issues on Your Site](https://support.wix.com/en/article/wix-editor-fixing-spacing-and-alignment-issues-on-your-site).

**Grade:** correctness **2/2** · completeness **1/2**

**Grader's note:** Gives valid general page/footer gap fixes, but misses the expert's dynamic-item-page cause (design to the shortest item, use strips), which was not in the retrieved articles.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 5. q040 (apps_commerce)

**Question:** How long will it take for my products to show up in a Wix Google Ads campaign?

**Expert answer (WixQA):**

> You should connect your [Google Mechant] (https://support.wix.com/en/article/wix-stores-adding-and-setting-up-google-merchant-solutions) account first and have your products approved there. 
>   
>   In Google Merchant Solutions tab you can see an overview of the status of your products at the top of the page. All your products with the 'Live' status that are also set to 'Visible' in Google Merchant Solutions appear across Google's channels as part of your campaign. After you list your products on Google Merchant Solutions, it can take up to 72 hours for Google to approve them.
>   
>   Once you have the approved products, you can create your campaign, purchase a subscription and launch it. After that, you will be able to track your campaign's progress and metrics from the Google Ads with Wix dashboard.

**App answer****:**

> Here's what the help articles say about timing:
> 
> - **Google approval of your products:** After you list your products on Google Merchant Solutions, it can take **up to 72 hours** for Google to approve them.
> - **Listing products on Google:** Once your products are ready, Google reviews them. This usually happens quickly but can take **up to 3 days**.
> - **Campaign visibility:** Only products with the 'Live' status that are also set to 'Visible' in Google Merchant Solutions appear in your campaign.
> 
> The Performance Max Shopping campaign option only appears after your Google Merchant Solutions account is connected and your products are submitted and approved.
> 
> Source: https://support.wix.com/en/article/google-ads-with-wix-about-google-ads-performance-max-shopping-campaigns

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Gives the 72-hour approval window and Live plus Visible requirement as the expert does; the 72-hour and 3-day bullets are slightly redundant.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 6. q047 (domains_email)

**Question:** I need to update the og:image for my entire site to ensure the correct image appears when the link is posted on social media. I also want to know if this will affect the image when the link is posted in an email or on Instagram.

**Expert answer (WixQA):**

> To update the og:image for your entire site, you can follow these steps: 
> 1. Open your site's settings in the Wix Editor.
> 2. Click on 'Website settings'.
> 3. Scroll down to 'General social image' and click 'Upload Image'.
> 4. Select an image or upload a new one, then click 'Choose File' to add it.
> 5. Click 'Save' at the top of the dashboard and publish your site.
> 
> This will ensure the correct image appears when your site link is shared on social media platforms like Facebook and Twitter or other social networks.

**App answer** (handed to a person)**:**

> Yes, changing the site-wide og:image updates the image shared for pages that don't have their own. Here's how:
> 
> 1. Open your site's settings.
> 2. Click **Website settings**.
> 3. Scroll down to **General social image** and click **Upload Image**.
> 4. Select an image, or click **+ Upload Media** to upload one, then click **Choose File**.
> 5. Click **Save** at the top of the dashboard.
> 6. Publish your site.
> 
> A few things to know:
> - Og:images should have an aspect ratio of 1.91:1 (width about 1.9 times the height) to avoid cropping.
> - If a page has its own og:image, that page keeps using it. Pages without one use the site image.
> - **Facebook and X:** The site image is used for shares on these networks.
> - **Instagram:** Each social network chooses its own title, description and image, so the image may not always be used. The articles don't say how Instagram handles this.
> - **Email:** The articles don't cover how links shared by email display, so I've passed your question to the support team.

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Correct site-wide og:image steps plus the article's caveats on page overrides and networks choosing their own image; handing off the email part, which the articles don't cover, follows policy.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 7. q048 (payments)

**Question:** Im encountering an issue with my payment settings on my unpublished website. The error message says that payouts are on hold.

**Expert answer (WixQA):**

> Payouts are placed on hold if there is an issue blocking your payout. The held amount includes the payout on hold, plus any other available funds that cannot be sent to your bank because of the issue. Once the issue has been identified and resolved, the payout will be added to your next [scheduled payout](https://support.wix.com/en/article/scheduled-payouts-in-wix-payments). 
>   
>   Payouts are placed on hold if:
>   You have a failed payout.
>   You have an unresolved [verification issue] (https://support.wix.com/en/article/wix-payments-verification-process).
>   
>   Please click on the payout in your Wix Payments dashboard to see the reason for the payout failure and for instructions on how to resolve it.
>   
>   If it is a failed payout:
>   There are many reasons why a payout may fail, such as incorrect bank account details, or even your bank changing ownership. To help avoid payout failures, we recommend you follow the 2 troubleshooting steps below:
>   
>   Step 1 | Verify the bank details associated with your Wix Payments account:
>   Make sure that you've registered your bank account details correctly: The bank account holder's name must match the name of the Wix Payments account owner.
>   For example, if you've registered to Wix Payments under Lisa Harrison but the associated bank account is listed as ""Lisa's Cupcakes"", the transfer will fail.
>   
>   1. [Go to Accept Payments] (https://users.wix.com/signin?originUrl=https%3A%2F%2Fwww.wix.com%2Fmy-account%2Fsite-selector%3FbuttonText%3DSet+Up+Payments%26title%3DSelect+a+Site%26autoSelectOnSingleSite%3Dtrue%26actionUrl%3Dhttps%3A%2F%2Fwww.wix.com%2Fdashboard%2F%7B%7BmetaSiteId%7D%7D%2Fpayments%2F&postLogin=https%3A%2F%2Fwww.wix.com%2Fmy-account%2Fsite-selector%3FbuttonText%3DSet%2BUp%2BPayments%26title%3DSelect%2Ba%2BSite%26autoSelectOnSingleSite%3Dtrue%26actionUrl%3Dhttps%253A%252F%252Fwww.wix.com%252Fdashboard%252F%257B%257BmetaSiteId%257D%257D%252Fpayments%252F&overrideLocale=en&forceRender=true) in your site's dashboard.
>   2. Click Manage next to Wix Payments.
>   3. Click Edit Account Details next to Account Details.
>   4. Check the information listed under Bank Details. If necessary, correct it and click Save. 
>   
>   
>   Step 2 | Verify that your bank account can receive EFT payments:
>   Wix Payments sends payouts to your bank account as EFT payments (Electronic Funds Transfer). If you're located in the US, the payouts are sent as ACH transfers. If you have a failed payout, you should verify with your bank that your account can receive such a transfer.
>   If your account cannot receive EFT payments, update your settings to a different bank account that can receive them. Make sure that the account details match, as described in step 1 above.
>   
>   As soon as your payment details are updated, and your new account details have been verified, the funds will be included in your next scheduled payout.

**App answer****:**

> A payout is on hold when it fails to reach your bank account. The funds stay on hold until the issue is fixed, then go out in your next scheduled payout. Check the cause in your Payouts on Hold section, then:
> 
> 1. Go to **Accept Payments** in your site's dashboard and click **Manage** next to Wix Payments.
> 2. Click **Edit Account Details** next to Account Details, then check the **Bank Details**.
> 3. Make sure the bank account holder's name matches the name on your Wix Payments account. For example, if you registered as Lisa Harrison, an account named "Lisa's Cupcakes" will fail.
> 4. Confirm with your bank that the account can receive EFT payments (ACH transfers in the US). If it can't, enter a different bank account.
> 5. Click **Resubmit**. Once the details are verified, the held funds are included in your next scheduled payout.
> 
> Source: https://support.wix.com/en/article/failed-payout-in-wix-payments

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Matches the expert's failed-payout troubleshooting (bank name match, EFT/ACH, next scheduled payout); the verification-issue cause is not in the retrieved articles.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 8. q049 (site_editor)

**Question:** Im encountering an Error 403 "We Looked Everywhere For This Page" while trying to modify my website.

**Expert answer (WixQA):**

> "A 403 error occurs when a visitor does not have the relevant permissions to access a collection that appears on the page. Edit the permissions to allow the visitor to access the page. 
> 
> 1. [Go to CMS](https://www.wix.com/my-account/site-selector/?buttonText=Go%20to%20CMS&title=Select%20a%20Site&autoSelectOnSingleSite=true&actionUrl=https://www.wix.com/dashboard/%7B%7BmetaSiteId%7D%7D/database/) in your site's dashboard.
> 2. Click the relevant collection.
> 3. Click **More Actions** at the top and select **Permissions & privacy**.
> 
> Make sure the URL (web address) you entered is correct. Clear your browser's [cache](https://support.wix.com/en/article/clearing-your-browsers-cache) and [cookies](https://support.wix.com/en/article/clearing-wix-cookies-from-your-browser). Go to the web address you are trying to view again. If the problem persists, [contact us](https://support.wix.com/en/article/contacting-wix-customer-care-for-support) and we will be happy to help."

**App answer****:**

> A 403 Forbidden error means your browser isn't authorized to view that page. Try these steps:
> 
> - Check that the web address you entered is correct.
> - Clear your browser's cache and cookies, then open the page again.
> - Reload the page with Ctrl + F5 (or Cmd + R on a Mac).
> - If the error only appears in one browser, try another supported browser.
> 
> The 403 article is written for live sites, so it may not cover an error that appears inside the editor. If the error continues after these steps, tell me which page or editor action triggers it, and I can pass this to our support team.

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Gives the article's 403 steps (URL, cache and cookies) and fairly notes the article is for live sites; the expert's CMS collection-permissions fix is not in the articles.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 9. q051 (account)

**Question:** How can I access analytics as a collaborator on a Wix site?

**Expert answer (WixQA):**

> Check with the site owner to ensure your role includes permission to view site analytics. To check or change your role and permissions, go to Roles & Permissions in your site's dashboard, find your name, and if needed, the site owner can change your role to include the necessary permissions.

**App answer****:**

> Access to Analytics depends on your collaborator role. Here's what the help articles say:
> 
> - **Check your role's permissions:** Analytics is available to collaborators whose role includes the **View Site Analytics** permission. The site owner can check this under Roles & Permissions > Manage Roles > View / Edit > Analytics.
> - **Get invited with the right role:** The site owner sends the invite from Roles & Permissions in the site dashboard by clicking Invite Collaborators, entering your email, selecting a role, and clicking Send Invite. Once you accept the invite, you can access the site's permitted features.
> - **View reports:** By default, pre-built Analytics reports are visible to all collaborators with permission to view Analytics data. Reports the site owner or another user created or duplicated are visible only to their creator and the site owner, unless they've been shared with you.
> 
> If you can't see Analytics after accepting an invite, ask the site owner to check your role's permissions.
> 
> Source: https://support.wix.com/en/article/sharing-your-wix-analytics-reports-with-contributors

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Matches expert: access depends on the View Site Analytics permission, checked under Roles & Permissions, with useful report-visibility detail from the article.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 10. q053 (billing)

**Question:** can I buy a premium plan but build my website on other platforms

**Expert answer (WixQA):**

> Wix Premium Plans are designed to be used with websites built on the Wix platform. If you purchase a Premium Plan, it will apply to your Wix site, and you cannot use Wix Premium Plans for a site built on another platform.

**App answer** (handed to a person)**:**

> I'm not sure about that one. The help articles I have cover Wix Premium plans, which are assigned to Wix sites, but they don't say whether a plan can be used with a site built on another platform.
> 
> What I can tell you from the articles:
> - Premium plans are assigned to a single Wix site. You can move a plan between your own Wix sites.
> - Premium plans add features such as a custom domain, removal of Wix ads, and more storage.
> 
> If you want to confirm whether this works for an external site, I can pass your question to our support team.

**Grade:** correctness **1/2** · completeness **1/2**

**Grader's note:** Doesn't give the expert's clear no; it hedges, notes plans are assigned to Wix sites and hands off, which is reasonable since no retrieved article says this directly.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 11. q056 (payments)

**Question:** How can I get a refund for a renewal payment I did not want to renew?

**Expert answer (WixQA):**

> The 14-day trial period does not apply to renewal payments, but you can turn off auto-renewal to avoid future charges. For extenuating circumstances, you can request an expert to look into your situation.

**App answer** (handed to a person)**:**

> I'm sorry about the renewal charge. Our 14-day money-back guarantee only covers new Premium or Studio plans, not plan renewals, so I can't process a refund for this charge myself.
> 
> To stop future renewals, turn off auto renewal before your next payment date:
> 
> 1. Go to **Premium Subscriptions** in your Wix account.
> 2. Click the **More Actions** icon next to the relevant plan.
> 3. Click **Cancel Plan**.
> 4. Click **Cancel Now**, then confirm by clicking **Cancel Now** again after giving feedback.
> 
> Turning off auto renewal ends the plan when it expires. You can see the exact date under **Next payment due** in Premium Subscriptions.
> 
> Source: https://support.wix.com/en/article/turning-off-the-auto-renewal-for-a-wix-premium-plan
> 
> I've passed your conversation to the support team, who can look into the renewal charge.

**Grade:** correctness **2/2** · completeness **2/2** · wording issue

**Grader's note:** Correct that renewals aren't covered, gives the auto-renew off steps and rightly hands off the disputed charge, but calls Wix's refund policy 'Our 14-day money-back guarantee'.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 12. q059 (apps_commerce)

**Question:** when booking again can I see times that are already taken

**Expert answer (WixQA):**

> when booking again on the desktop version, you can see the time slots that are already taken by viewing your Booking Calendar, which shows all scheduled appointments, classes, and courses, including any blocked times.

**App answer** (handed to a person)**:**

> The help articles I have don't say whether already-booked times are visible to customers when they book. What they do cover:
> 
> - **Your Booking Calendar** (for you as the site owner) shows all sessions and free time slots in weekly, daily, staff or schedule views.
> - **Time buffers** block times that would leave no break before or after an existing booking, so clients can't book those slots.
> - **Blocked time** stops clients from booking new appointments in that window, without affecting existing appointments.
> 
> I've passed your question to the support team so someone can confirm exactly what your clients see when booking.

**Grade:** correctness **2/2** · completeness **1/2**

**Grader's note:** Mentions that the Booking Calendar shows all sessions but frames the question as unanswered and hands off instead of plainly saying the calendar shows taken slots; handing off is acceptable since client-side visibility isn't covered.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 13. q062 (other)

**Question:** Can work be saved when a participant is in an online course?

**Expert answer (WixQA):**

> Participants' progress in an online program is automatically saved as they complete each step, so if they accidentally log out, they can log back in and their progress will not be lost.

**App answer** (handed to a person)**:**

> I'm sorry, the help articles I have don't say whether a participant's work in an online course can be saved partway through. They do say members can track their progress in each program and complete each part at their own pace. I've passed your question to the support team so they can confirm the answer for you.

**Grade:** correctness **1/2** · completeness **0/2**

**Grader's note:** Articles only mention tracking progress at own pace, not auto-saving, so the hand-off is reasonable but the main point (progress is saved) is not given.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 14. q067 (billing)

**Question:** i want to change my plan

**Expert answer (WixQA):**

> To change your Wix plan, go to the Premium Subscriptions page in your Wix account, click the More Actions icon next to your current plan, select 'Change Plan' and choose the new plan you want. Follow the on-screen instructions to complete the process.

**App answer****:**

> You can change your Premium or Studio plan to a different plan of the same duration (for example, monthly to another monthly plan) at any time.
> 
> 1. Go to **Premium Subscriptions** in your Wix account.
> 2. Click the **More Actions** icon next to the relevant plan.
> 3. Click **Change Plan**.
> 4. Select the plan you want and follow the on-screen steps.
> 
> If you don't see the Change Plan button (for example, because the plan was transferred from another account), the article describes a workaround that involves cancelling auto-renewal, duplicating your site, and upgrading. Read the full steps here: https://support.wix.com/en/article/changing-your-premium-plan-4954690
> 
> If you want to change your billing cycle instead, see: https://support.wix.com/en/article/changing-the-subscription-period-of-your-premium-plan

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Matches expert steps and adds the same-duration rule and billing-cycle link from the articles.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 15. q068 (domains_email)

**Question:** How can I add an MX record to Wix for a domain connected via name servers?

**Expert answer (WixQA):**

> To add an MX record to Wix while your domain is connected via name servers: Go to Domains in your Wix account, click the Domain Actions icon next to the relevant domain, select 'Edit MX Records,' click '+ Add Another' to add a new MX record, enter the mail server address and priority for the new MX record, and click 'Save.'

**App answer****:**

> Since your domain is connected via name servers, you can add MX records directly in your Wix account:
> 
> 1. Go to **Domains** in your Wix account.
> 2. Click the **Domain Actions** icon next to the relevant domain.
> 3. Select **Edit MX Records**.
> 4. Open the drop-down menu and check whether your email provider is listed:
>    - **If listed:** select it, click **Start Connecting**, and you're done. Wix adds the MX records for you.
>    - **If not listed:** click **Other (provider not on the list)** and continue below.
> 5. For a provider not on the list, get the MX records (and any other required DNS records) from your email provider. Then enter each mail server address in the **Points to** field. Add the record with the lowest Priority value first, then click **+ Add Another** for each additional record.
> 6. Click **Connect Business Email**.
> 7. If your email provider also asks for other DNS records, click the **Show More** icon, select **Manage DNS Records**, click **+ Add Record**, enter the details, and click **Save**, then **Save Changes**.
> 
> For more detail, see [Adding or Updating MX Records in Your Wix Account](https://support.wix.com/en/article/adding-or-updating-mx-records-in-your-wix-account).

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Matches expert: Edit MX Records, + Add Another, priority order, from the MX records article.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 16. q071 (site_editor)

**Question:** How to shorten or narrow a hover box and make a slanted text box horizontal in Wix Editor

**Expert answer (WixQA):**

> To make a hover box smaller, drag the side handles inward or enter specific dimensions in the Inspector panel. To make a slanted text box horizontal, enter hover mode, select the text box, and use the rotation handle or enter a rotation value in the Inspector panel. If adding a white box inside a text box in hover mode causes issues, use the 'Add to Hover' icon to add elements specifically in hover mode.

**App answer****:**

> Here's how to handle both in the Wix Editor:
> 
> **Shorten or narrow a hover box**
> 
> The help articles don't describe a hover-box-specific resize step, but the general element method should work:
> 
> 1. Click the hover box in your editor.
> 2. Enter a number in the **W** field (width) or **H** field (height) on the Editor toolbar.
> 
> Tip: Check the exact size by clicking the element and viewing it in the Editor toolbar. You can also drag the stretch handles, but that's less precise.
> 
> **Make a slanted text box horizontal**
> 
> If the text box is tilted, it's rotated. To straighten it:
> 
> 1. Click the text box in your editor.
> 2. Enter **0** in the rotation field next to the Rotation icon on the Editor toolbar.
> 3. Press Enter.
> 
> For more on hover boxes, see [Adding and Setting Up a Hover Box](https://support.wix.com/en/article/wix-editor-adding-and-setting-up-a-hover-box).

**Grade:** correctness **2/2** · completeness **2/2**

**Grader's note:** Covers resizing (W/H fields or handles) and setting rotation to 0, matching the expert's two main points; toolbar steps are not in the shown chunks but likely from unshown ones.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 17. q089 (payments)

**Question:** I need help getting an extension on my payment date for my Wix premium subscription

**Expert answer (WixQA):**

> Currently, you cannot change the payment date for a Wix premium subscription. If you need further assistance, please contact Wix Customer Care directly.

**App answer** (handed to a person)**:**

> I couldn't find a way to change the payment date for a Premium plan in the help articles. The payment-date guide covers recurring Pricing Plans and Wix Stores subscriptions in your site dashboard, not Premium plans.
> 
> What I can share: Premium plans renew automatically at the end of each period. Monthly plans are charged on the plan's expiration date. Yearly plans are charged 14 days before expiration. You can see the exact date under **Next payment due** in Premium Subscriptions in your Wix account. You can also change your billing cycle there (More Actions icon next to the plan, then Change Billing Cycle); see [Changing the Subscription Period of Your Plan](https://support.wix.com/en/article/changing-the-subscription-period-of-your-premium-plan).
> 
> I've passed the conversation to the support team.

**Grade:** correctness **2/2** · completeness **1/2**

**Grader's note:** Correctly finds no way to change a Premium payment date and hands off, but doesn't plainly say it isn't possible; renewal-timing facts come from a cited article outside the top three listed.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 18. q091 (apps_commerce)

**Question:** why are some people who fill out a form listed as subscribe and unsubscribe

**Expert answer (WixQA):**

> Contacts who fill out a form on your site can be listed as 'subscribed' or 'unsubscribed' based on their consent to receive marketing emails. 'Subscribed' means they have given permission to receive your newsletters or updates, while 'unsubscribed' means they have opted out of receiving such emails. You can manage these statuses in the Contacts section of your site's dashboard.

**App answer** (handed to a person)**:**

> The help articles I have don't explain the subscribe and unsubscribe labels on form submitters, so I can't tell you for certain why some people show that way. Here's what they do cover:
> 
> - **Subscribers:** When someone submits a subscribe form, they're added to your contact list with a 'Subscriber' label. If they've been subscribed, you'll see a 'SUBSCRIBED' label on their contact card.
> - **Double opt-in:** If this is turned on, subscribers must verify their email before they can subscribe. Someone who hasn't verified yet may not show as subscribed.
> 
> I've passed your question to the support team so they can look into the labels.

**Grade:** correctness **1/2** · completeness **1/2**

**Grader's note:** Articles don't explain the subscribed/unsubscribed labels (marketing consent), so the partial info plus hand-off is reasonable; the double opt-in guess is hedged.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 19. q094 (other)

**Question:** Why is the video not playing sound even when sound is enabled?

**Expert answer (WixQA):**

> Videos set to autoplay always start on mute due to browser restrictions. Turning off autoplay will allow sound to play when users press the play button.

**App answer****:**

> This is usually caused by browser autoplay restrictions. Videos set to autoplay always start muted, because browsers block autoplay with sound. Safari, Chrome and Firefox no longer support autoplay in the way you might expect, and some only allow autoplay when the sound is muted. ([Wix Video: Autoplay for Videos](https://support.wix.com/en/article/wix-video-autoplay-for-videos))
> 
> A few things to check:
> - **Autoplay setting:** In the editor, click the Wix Video player, then Settings, then the Player tab. Autoplay on load starts the video automatically, but it stays muted.
> - **Visitor's browser:** Visitors may need to change the autoplay settings in their own browser for autoplay elements to play. ([Autoplay on Desktops and Laptops](https://support.wix.com/en/article/autoplay-on-desktops-and-laptops))
> - **Mobile devices:** Apple and Chrome may block autoplay on some phones to avoid data charges, and iOS disables autoplay in low-power mode. ([Wix Editor: Setting Up Your Video for Your Mobile Site](https://support.wix.com/en/article/wix-editor-setting-up-your-video-for-your-mobile-site))
> 
> If your video is in a blog category feed, you can turn sound on or off with the Play with sound toggle under Video Settings in that feed.

**Grade:** correctness **2/2** · completeness **1/2**

**Grader's note:** Correctly blames autoplay muting, but doesn't give the expert's fix (turn off autoplay so sound plays on click), though the article shows the toggle.

**Your check:** [ ] agree  [ ] disagree  Note:

---

## 20. q096 (site_editor)

**Question:** how to get the same view for mobile and desktop website

**Expert answer (WixQA):**

> to have the same view for both your mobile and desktop website, disable the mobile-friendly view by clicking 'Settings' in the Wix Editor, selecting 'Mobile Friendly', toggling the switch to disable, and clicking 'Close'. This may impact site performance and SEO on mobile devices.

**App answer****:**

> Your mobile site is an automatically created view of your desktop site, so it can't be made identical. Changes you make in the mobile view don't affect the desktop view, and the mobile layout adjusts content to fit smaller screens.
> 
> What you can do to make the mobile view match your desktop as closely as possible:
> 
> - **Customize your menu:** Edit the menu on desktop first, then go to the mobile view (hover over the desktop icon on the top bar of ADI and click Mobile) and use the Show/Hide icon to choose which elements appear on mobile.
> - **Adjust page layout:** In the mobile Editor, use Page Layout Optimizer to optimize a page, or drag the Page Height icon to change the page size.
> - **Fix alignment or gaps:** Drag elements to new positions, use Auto Space on Drag for even spacing, or use the Spacing Guide to find and reduce gaps.
> - **Unhide elements:** Check the Hidden on Mobile panel if an element from desktop is missing on mobile.
> 
> If you turn off the mobile-friendly view, visitors on phones will see the desktop view instead, but Wix doesn't provide support for issues with that.
> 
> Sources: https://support.wix.com/en/article/adi-customizing-your-menu-for-your-mobile-view, https://support.wix.com/en/article/wix-editor-troubleshooting-layout-issues-on-your-mobile-site, https://support.wix.com/en/article/wix-editor-about-the-mobile-version-of-your-site

**Grade:** correctness **1/2** · completeness **1/2**

**Grader's note:** Opens by saying mobile can't match desktop, which is misleading; mentions turning off mobile-friendly view only at the end and skips the Settings > Mobile Friendly steps the article gives.

**Your check:** [ ] agree  [ ] disagree  Note:

---
