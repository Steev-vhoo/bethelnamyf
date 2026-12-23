import { Site } from "@/components/site";
import { VERSIONS, editions } from "@/lib/bible";

export const metadata = { title: "Bible versions" };
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  NKJV: "Scripture quotations marked NKJV are taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.",
  NIV: "Scripture quotations marked NIV are taken from The Holy Bible, New International Version® NIV®. Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® Used by permission of Biblica, Inc.® All rights reserved worldwide.",
};

export default async function Scripture() {
  const now = await editions();
  return (
    <Site>
      <section className="section wrap stack" style={{ maxWidth: 760 }}>
        <h1>Bible versions</h1>
        {VERSIONS.map((v) => (
          <div key={v.short} className="stack tight">
            <h2>{v.name} ({v.short})</h2>
            <p>{NOTICES[v.short]}</p>
            <p>The {v.short} text may not be quoted in any publication made available to the public by a Creative Commons license, and may not be translated into any other language. <a href={v.owner}>{v.owner.replace("https://www.", "")}</a></p>
            {now.find((e) => e.short === v.short)?.copyright && <p className="small">{now.find((e) => e.short === v.short)!.copyright}</p>}
          </div>
        ))}
        <h2>King James Version (KJV)</h2>
        <p>We show the King James Version when the others are not available.</p>
        <p>NKJV and NIV are supplied by <a href="https://api.bible">API.Bible</a>.</p>
      </section>
    </Site>
  );
}
