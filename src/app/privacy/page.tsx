import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { SITE } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: `What ${SITE.name} stores about you and why.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy notice"
      intro={`This explains what ${SITE.name} keeps about you, why, and what you can ask us to do with it. We keep as little as the game needs.`}
    >
      <section>
        <h2>What we keep</h2>
        <ul>
          <li>
            <strong>If you play as a guest:</strong> your game save stays in your own browser. We don&apos;t receive it unless you
            make an account.
          </li>
          <li>
            <strong>If you make an account:</strong> your email, display name, a scrambled (hashed) form of your password, your game
            save (what you own, whether earning is on, your companies&apos; and country&apos;s names and settings, your daily reward amounts and streak, your play streak, time spent online for random events, when you were last seen, and random events you haven&apos;t read yet), when you confirmed your age, and which version of the Terms you accepted. We never store your actual password.
          </li>
          <li>
            <strong>Chat:</strong> messages you send, who they went to, when, and any reports on them; players you block; and when
            you were last online, so other players can see who is online to message. Other players see your display name next to
            your messages, and on the leaderboards with your game balance if you&apos;re on one. Reported and deleted messages are kept
            so we can deal with abuse.
          </li>
          <li>
            <strong>Visitor counts:</strong> a random ID in your browser lets us count how many people are playing right now, today
            and this month. It isn&apos;t linked to your name or email.
          </li>
          <li>
            <strong>Security:</strong> to stop abuse we briefly keep scrambled (hashed) forms of IP addresses and emails for rate
            limits, and they expire on their own.
          </li>
        </ul>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>
          We use one cookie, which keeps you signed in for up to 30 days. It isn&apos;t used for ads or tracking. If ads are added
          later, this notice and the Terms will be updated first.
        </p>
      </section>

      <section>
        <h2>Who handles it</h2>
        <ul>
          <li>The site runs on Vercel, and accounts and saves are stored in a MongoDB Atlas database.</li>
          <li>We don&apos;t sell your data or share it with advertisers.</li>
        </ul>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>You can log out at any time, and use Start over to clear your game save.</li>
          <li>You can ask us to delete your account and everything linked to it.</li>
          <li>We keep account data until you ask us to delete it, or until the game shuts down.</li>
        </ul>
      </section>

      <section>
        <h2>Changes</h2>
        <p>We update this notice whenever the game starts keeping something new, and change the version date at the top.</p>
      </section>
    </LegalPage>
  );
}
