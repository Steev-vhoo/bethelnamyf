import { Site } from "@/components/site";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <Site>
      <section className="section wrap stack" style={{ maxWidth: 760 }}>
        <h1>Privacy</h1>
        <h2>What we keep</h2>
        <p>For members: name, phone number, birthday (day and month, never the year), email address, team, attendance, parts in programmes, and dues paid.</p>
        <h2>Who can see it</h2>
        <p>Visitors see totals only. You can see your own record. Executives can see member records so they can run the fellowship. Payments are seen only by you and the people a super admin has named as finance officers.</p>
        <h2>What you choose</h2>
        <p>Your birthday appears on the home page only if you agree, with your first name, day and month. You can change your mind at any time in My area.</p>
        <h2>Shop orders</h2>
        <p>When you order, we keep your name, phone number and what you bought, so we can hand it over and keep honest accounts. Only the shop managers and super admins see your details. Your order page shows what you bought, but never your name or number.</p>
        <p>If you’re a member and add something you sell, run or do, anyone can see your name, the number you gave, and your words and picture. You choose what to add, and you can take it off at any time. We email you when an executive has checked it, unless you turn that off in My area.</p>
        <h2>Challenges</h2>
        <p>The points table shows teams, never people. Only you see your own points and quiz answers. If you take a challenge as a team, your teammates see the team’s answers. Executives see how many people answered and how many were right. When you write what you learned from a reading, only you and the executives can read it. We email you when it’s reviewed, unless you turn that off in My area.</p>
        <h2>Counting visits</h2>
        <p>We use Vercel Web Analytics to see how many people visit the public pages, which pages they open, which site they came from, and their country and type of device. It uses no cookies and doesn’t tell us who you are. We don’t count My area or the executive area, and we leave order links and email addresses out.</p>
        <h2>Daily scripture</h2>
        <p>API.Bible supplies the NKJV and NIV text. Each time a verse is shown, your browser tells them which one, with a random number for your device and visit. We never send them your name or account.</p>
        <h2>Photos and executives</h2>
        <p>Photos and the names of executives are public, so we add them only when the people shown have agreed. A photo that is taken down can take up to an hour to disappear everywhere.</p>
        <h2>Corrections and removal</h2>
        <p>You can correct your details in My area. To have a photo or your record removed, speak to any Bethel MYF executive.</p>
      </section>
    </Site>
  );
}
