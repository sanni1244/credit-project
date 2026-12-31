import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { GAME } from "@/config/game";
import { MIN_AGE } from "@/config/legal";
import { SITE } from "@/config/site";

export const metadata: Metadata = {
  title: "Terms",
  description: `The rules for playing ${SITE.name}.`,
  alternates: { canonical: "/terms" },
};

const billions = (n: number) => `$${(n / 1e9).toLocaleString()} billion`;

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      intro={`These Terms are the rules for playing ${SITE.name}. By making an account you agree to them. If you play without an account, they still apply to how you use the site.`}
    >
      <section>
        <h2>1. It&apos;s a game, not real money</h2>
        <ul>
          <li>{`${SITE.name} is a free game. The ${billions(GAME.fortuneUsd)} you spend is pretend money, and nothing you "buy" is real, delivered or owned by you.`}</li>
          <li>No real payments happen in the game. We will never ask for your card or bank details to play.</li>
          <li>Game money, items and scores have no cash value and can&apos;t be sold, swapped or withdrawn.</li>
          <li>
            Money you &ldquo;earn&rdquo; in the game (from schools, the Presidency item or your own company) is pretend money too.
            It never turns into real money.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Prices are estimates</h2>
        <ul>
          <li>Prices come from public sources on the dates we list, and some are our own estimates. They may be out of date or wrong.</li>
          <li>Don&apos;t use them for real buying, investing or money decisions. Nothing here is financial advice.</li>
          <li>We may change prices, items, limits and game rules at any time to keep the game fair and fun.</li>
        </ul>
      </section>

      <section>
        <h2>3. Parody, and no connection to real people or brands</h2>
        <ul>
          <li>The game is a parody about extreme wealth. It is not made, endorsed or sponsored by Elon Musk, or by any company, country, team or person named in it.</li>
          <li>Product and company names belong to their owners and are used only to describe things you can pretend to buy.</li>
          <li>Some items are satire (for example &ldquo;bad deeds&rdquo;). They don&apos;t describe real events, and they aren&apos;t encouragement to do anything.</li>
          <li>
            Nuclear weapons, black-market and Villain items are satire about the misuse of power. The game gives no real information
            about them and doesn&apos;t encourage harming anyone.
          </li>
        </ul>
      </section>

      <section>
        <h2>{`4. Accounts are for people ${MIN_AGE} and older`}</h2>
        <ul>
          <li>{`You can play as a guest. To make an account you must be ${MIN_AGE} or older, and you confirm this when you sign up.`}</li>
          <li>{`Signed-in players can see a small section of adult items (for example condoms and adult products). If you are under ${MIN_AGE}, don't make an account.`}</li>
          <li>Give a real email address you control, keep your password private, and don&apos;t share or sell your account.</li>
          <li>We may close an account that was made for someone under the minimum age.</li>
        </ul>
      </section>

      <section>
        <h2>5. Play fair</h2>
        <ul>
          <li>Don&apos;t use bots, scripts or tricks to get around buying limits, rate limits or the guest limit.</li>
          <li>Don&apos;t try to break, overload or get unauthorised access to the site, other accounts or our database.</li>
          <li>Pick a display name that isn&apos;t offensive, hateful, sexual or pretending to be someone else.</li>
          <li>We may reset scores, remove names or suspend accounts that break these rules.</li>
        </ul>
      </section>

      <section>
        <h2>5a. Chat and messages</h2>
        <ul>
          <li>
            Signed-in players can use chat: News (announcements from us), Everyone (all players), the President channel (only
            players holding the Presidency item can post, everyone can read), and direct messages with other players. You can
            start a direct message with someone who is online, and keep talking once they write back.
          </li>
          <li>
            Be kind. No harassment, hate, threats, sexual messages, spam, scams, or sharing anyone&apos;s personal details,
            including your own. Links aren&apos;t allowed. Messages are limited in length and in how many you can send in a short time.
          </li>
          <li>
            You can report a message or block a player. A message with several reports is hidden until we look at it. We can delete
            any message and suspend players who break these rules. Chat is between players; we don&apos;t check messages before they
            appear, so don&apos;t trust anyone asking for money, passwords or contact details.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Game rules that can change</h2>
        <ul>
          <li>
            <strong>Saint and Villain levels:</strong> what you own and how you run your companies give you Saint (good) and
            Villain (bad) points, as levels from 0 to 10. You can see them in your account window. Some items, such as the
            nuclear ones, open only to players with a high enough Villain level who own the Presidency item. Players with a very
            high Saint level can be refused shady items, and players with a very high Villain level can be refused good causes.
          </li>
          <li>
            <strong>Earning:</strong> with an account, some items pay you while you own them and earning is switched on. Earnings
            are worked out by our server. Away from the game, they keep their full pace for {`${GAME.away.fullHours}`} hours, build up
            at {`${Math.round(GAME.away.calmPace * 100)}%`} pace until {`${GAME.away.calmHours}`} hours, then stop. Items that
            earn sell back for {`${Math.round(GAME.earning.sellBackShare * 100)}%`} of their price.
          </li>
          <li>
            <strong>Your own companies:</strong> with an account, you can run one small company and one mega company at a time.
            Each costs game money to start, which isn&apos;t refunded. You choose its staff, pay, bonuses, benefits, working hours,
            product quality and your own salary. An open company runs by itself in real time, one game month every real minute,
            paid from your game money. While you&apos;re away it runs at full pace for {`${GAME.away.fullHours}`} hours, calmly at
            {` ${Math.round(GAME.away.calmPace * 100)}%`} pace until {`${GAME.away.calmHours}`} hours, then waits for you. It pauses
            by itself when your money runs out, and its last month can take you below zero. How you treat staff changes how much it sells.
          </li>
          <li>
            <strong>Running a country:</strong> with an account, if you own the Presidency item and a country, you can run that
            country: set its taxes, schools and hospitals, army, freedom and your own cut. It runs by itself in real time like a
            company, and its shortfall is paid from your game money. Most of any surplus stays in the country&apos;s treasury; a share of
            it and your cut come to you. Selling the country stops it. You can run one country to start with, and one more for every
            {` ${GAME.country.streakPerExtra}`} days in a row that you play. This is satire and says nothing about any real country.
          </li>
          <li>
            <strong>Random events:</strong> for every {`${GAME.events.onlineMinutes}`} minutes you spend in the game, something
            happens at random, good or bad, such as a tax refund, a storm, a big order for your company or floods in your country.
            If you come back after more than {`${GAME.away.calmHours}`} hours away, one thing will usually have gone wrong while you
            were gone. Each event changes your game money, and a card explains it. Events are made up and describe no real people or events.
          </li>
          <li>
            <strong>Daily reward:</strong> with an account, you can collect free game money once a day. Each new player gets their
            own randomly picked set of amounts, which grow for each day in a row you collect, and start again if you miss a day. Days follow UTC.
          </li>
          <li>
            <strong>Unlocking items:</strong> bigger items open in stages: owning a home, spending $1 billion in total, owning a
            sports team, holding the Presidency, then running a country. Some also need a play streak, which counts the days in a row
            you open the game while signed in (for example the Presidency, companies and countries). Missing a day starts the streak again.
          </li>
          <li>
            <strong>No top limit, and debt:</strong> there&apos;s no cap on how much game money you can have. Bad events, countries
            and companies can take you below zero. You can&apos;t buy while you&apos;re below zero, but you can sell.
          </li>
          <li>
            <strong>Leaderboards:</strong> the Richest board lists signed-in players with more than {`$${GAME.leaderboard.richMinUsd / 1e12} trillion`}, and the
            Poorest board lists players below zero. Boards show your display name and game balance to everyone.
          </li>
          <li>
            We may rebalance prices, points, earnings and limits, or reset saves, to keep the game fair and fun. Features still being
            built, such as timed Rush rounds and President of the World, will have their rules shown in the game and
            added here when they arrive.
          </li>
        </ul>
      </section>

      <section>
        <h2>7. Your data</h2>
        <p>
          How we handle your email, name and game saves is explained in the <a className="text-emerald-700 underline dark:text-emerald-400" href="/privacy">Privacy notice</a>.
        </p>
      </section>

      <section>
        <h2>8. No guarantees</h2>
        <ul>
          <li>The game is provided as it is. It may have bugs, go offline, or lose saves, and we can change or stop it at any time.</li>
          <li>As far as the law allows, we aren&apos;t responsible for any loss that comes from using the game or relying on its prices.</li>
        </ul>
      </section>

      <section>
        <h2>9. Changes to these Terms</h2>
        <p>
          When the game changes, we update these Terms and the version date at the top. If you have an account, we&apos;ll ask you to
          accept the new version the next time you visit. If you don&apos;t accept, you can still play as a guest or ask us to delete
          your account.
        </p>
      </section>

      <section>
        <h2>10. Law</h2>
        <p>These Terms are governed by the laws of the Federal Republic of Nigeria.</p>
      </section>
    </LegalPage>
  );
}
