'use strict';

const fs = require('fs');



// Pages actually fetched by the scraper. `url` in fallbackData is the public link shown on the site.
const servicesToScrape = [
  { name: 'SendPulse', url: 'https://sendpulse.com/prices/smtp' },
  { name: 'Mailgun', url: 'https://www.mailgun.com/pricing/' },
  { name: 'MailerSend', url: 'https://www.mailersend.com/help/plans-features-and-limits' },
  { name: 'Resend', url: 'https://resend.com/pricing' },
  { name: 'Brevo (Sendinblue)', url: 'https://www.brevo.com/pricing/' },
  { name: 'Mailjet', url: 'https://www.mailjet.com/pricing/' },
  { name: 'SMTP2GO', url: 'https://www.smtp2go.com/pricing/' },
  { name: 'Mailtrap', url: 'https://mailtrap.io/pricing/' },
  { name: 'Postmark', url: 'https://postmarkapp.com/pricing' },
  { name: 'Maileroo', url: 'https://maileroo.com/pricing' },
  { name: 'Sweego', url: 'https://api.sweego.io/billing/plans' },
  { name: 'EmailLabs', url: 'https://emaillabs.io/en/plan-comparison/' },
  { name: 'Emitlo', url: 'https://emitlo.com/en/' },
  { name: 'Bavimail', url: 'https://bavimail.com/pricing' },
  { name: 'AgentiSend', url: 'https://agentisend.com/pricing' },
  { name: 'SMTPfast', url: 'https://smtpfa.st/pricing' },
  { name: 'Sendkit', url: 'https://sendkit.dev/en/pricing' },
  { name: 'Lettermint', url: 'https://lettermint.co/pricing' }
];

// Curated fallback data, used only for a provider that has never been scraped
// successfully (otherwise the last known values from data.json are kept).
// dailyLimit: null = no daily cap. estimated: which figure is derived (x30 or /30)
// rather than published by the provider.
const fallbackData = [
  { name: 'SendPulse', dailyLimit: 400, monthlyLimit: 12000, estimated: 'daily', url: 'https://sendpulse.com/prices/smtp' },
  { name: 'Brevo (Sendinblue)', dailyLimit: 300, monthlyLimit: 9000, estimated: 'monthly', url: 'https://www.brevo.com/pricing/' },
  { name: 'Mailjet', dailyLimit: 200, monthlyLimit: 6000, url: 'https://www.mailjet.com/pricing/' },
  { name: 'Mailgun', dailyLimit: 100, monthlyLimit: 3000, estimated: 'monthly', url: 'https://www.mailgun.com/pricing/' },
  { name: 'Resend', dailyLimit: 100, monthlyLimit: 3000, url: 'https://resend.com/pricing' },
  { name: 'SMTP2GO', dailyLimit: 200, monthlyLimit: 1000, url: 'https://www.smtp2go.com/pricing/' },
  { name: 'Mailtrap', dailyLimit: 150, monthlyLimit: 4000, url: 'https://mailtrap.io/pricing/' },
  { name: 'MailerSend', dailyLimit: 100, monthlyLimit: 500, url: 'https://www.mailersend.com/help/plans-features-and-limits' },
  { name: 'Postmark', dailyLimit: null, monthlyLimit: 100, url: 'https://postmarkapp.com/pricing' },
  { name: 'Maileroo', dailyLimit: null, monthlyLimit: 3000, url: 'https://maileroo.com/pricing' },
  { name: 'Sweego', dailyLimit: 100, monthlyLimit: 3000, estimated: 'monthly', url: 'https://www.sweego.io/pricing' },
  { name: 'EmailLabs', dailyLimit: 300, monthlyLimit: 9000, url: 'https://emaillabs.io/en/plan-comparison/' },
  { name: 'Emitlo', dailyLimit: 400, monthlyLimit: 2000, url: 'https://emitlo.com/en/' },
  { name: 'Bavimail', dailyLimit: 200, monthlyLimit: 6000, url: 'https://bavimail.com/pricing' },
  { name: 'AgentiSend', dailyLimit: 170, monthlyLimit: 5000, url: 'https://agentisend.com/pricing' },
  { name: 'SMTPfast', dailyLimit: null, monthlyLimit: 3000, url: 'https://smtpfa.st/pricing' },
  { name: 'Sendkit', dailyLimit: 100, monthlyLimit: 3000, url: 'https://sendkit.dev/en/pricing' },
  { name: 'Lettermint', dailyLimit: null, monthlyLimit: 300, url: 'https://lettermint.co/pricing' }
];
const FALLBACK_VERIFIED = '2026-12-10T00:00:00.000Z';

// Strip tags/scripts from HTML and collapse whitespace
function toPlain(html) {
  return html
    .replace(/<script[^]*?<\/script>/gi, ' ')
    .replace(/<style[^]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;| /g, ' ')
    .replace(/&rarr;/g, '→')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

// "12,000" / "12.000" / "12 000" -> 12000
const num = s => parseInt(String(s).replace(/[^\d]/g, ''), 10);

// Load previous data if exists
function loadPreviousData() {
  try {
    if (fs.existsSync('data.json')) {
      const content = fs.readFileSync('data.json', 'utf8');
      return JSON.parse(content);
    }
    return [];
  } catch (error) {
    console.log('⚠️ Could not load previous data:', error.message);
    return [];
  }
}

// Simple text extraction function
function extractFromText(rawText, name) {
  if (!rawText) return null;

  // Normalize common whitespace quirks
  const text = rawText.replace(/\u00A0/g, ' ');

// --- Emitlo --- "2,000 → 12,000 emails for early signups 400 emails / day"
if (name === 'Emitlo') {
  const page = toPlain(text);
  const m = page.match(/(\d[\d,.]*)\s*(?:→|->)\s*(\d[\d,.]*)\s*emails\s*for\s*early\s*sign-?ups\s*(\d[\d,.]*)\s*emails\s*\/\s*day/i);
  if (m) {
    return {
      dailyLimit: num(m[3]),
      monthlyLimit: num(m[1]),
      note: `${num(m[2]).toLocaleString('en-US')}/month for early sign-ups`
    };
  }
  return null;
}

// --- Bavimail --- Free card comes first: "200 daily outbound emails ... 6,000 total monthly emails"
if (name === 'Bavimail') {
  const page = toPlain(text);
  const d = page.match(/(\d[\d,]*)\s*daily\s*outbound\s*emails/i);
  const m = page.match(/(\d[\d,]*)\s*total\s*monthly\s*emails/i);
  if (d && m) return { dailyLimit: num(d[1]), monthlyLimit: num(m[1]), note: null };
  return null;
}

// --- AgentiSend --- "No card, no expiry 5,000 emails a month Up to 170 a day"
if (name === 'AgentiSend') {
  const page = toPlain(text);
  const m =
    page.match(/No\s*card,\s*no\s*expiry\s*(\d[\d,]*)\s*emails\s*a\s*month\s*Up\s*to\s*(\d[\d,]*)\s*a\s*day/i) ||
    page.match(/on\s*Free[^.]{0,60}?(\d[\d,]*)\s*emails\s*a\s*month,\s*up\s*to\s*(\d[\d,]*)\s*a\s*day/i);
  if (m) return { dailyLimit: num(m[2]), monthlyLimit: num(m[1]), note: null };
  return null;
}

// --- SMTPfast --- "Free ... $0 forever 3,000 emails/month" (no daily cap published)
if (name === 'SMTPfast') {
  const page = toPlain(text);
  const m = page.match(/\$0\s*forever\s*(\d[\d,]*)\s*emails\s*\/\s*month/i);
  if (m) return { dailyLimit: null, monthlyLimit: num(m[1]), note: null };
  return null;
}

// --- Sendkit --- "Free $0 /month ... 3,000 emails/month" + "limited to 100 emails per day"
if (name === 'Sendkit') {
  const page = toPlain(text);
  const m = page.match(/Free\s*\$0\s*\/\s*month[^]{0,200}?(\d[\d,]*)\s*emails\s*\/\s*month/i);
  const d = page.match(/Free\s*plan\s*is\s*limited\s*to\s*(\d[\d,]*)\s*emails\s*per\s*day/i);
  if (m && d) return { dailyLimit: num(d[1]), monthlyLimit: num(m[1]), note: null };
  return null;
}

// --- Lettermint --- "Free 300 emails/month" (daily cap removed in 2025)
if (name === 'Lettermint') {
  const page = toPlain(text);
  const m = page.match(/Free\s*(\d[\d,.]*)\s*emails\s*\/\s*month/i);
  if (m) return { dailyLimit: null, monthlyLimit: num(m[1]), note: null };
  return null;
}

// --- EmailLabs ---
if (name === 'EmailLabs') {
  const page = text.replace(/\s+/g, ' ');

  // Target "Daily sending limits 300" and "Monthly sending limit 9 000" in Startup column
  // Pattern: "Daily sending limits" ... "300" ... "Monthly sending limit" ... "9 000"
  const dailyMatch = page.match(/Daily\s*sending\s*limits?[^]{0,100}?(\d{3})\b/i);
  const monthlyMatch = page.match(/Monthly\s*sending\s*limits?[^]{0,150}?(9\s*000|\d{1,2}\s*\d{3})\b/i);

  if (dailyMatch && monthlyMatch) {
    const daily = parseInt(dailyMatch[1], 10);
    const monthly = parseInt(monthlyMatch[1].replace(/\s/g, ''), 10);
    
    // Validate: daily should be 300, monthly should be 9000
    if (daily === 300 && monthly === 9000) {
      return {
        dailyLimit: daily,
        monthlyLimit: monthly,
        note: null
      };
    }
  }

  // Fallback: look for Startup plan context + both limits
  const startupDaily = page.match(/Startup[^]{0,500}?Daily[^]{0,100}?(\d{3})\b/i);
  const startupMonthly = page.match(/Startup[^]{0,500}?Monthly[^]{0,150}?(9\s*000)\b/i);
  
  if (startupDaily && startupMonthly) {
    const daily = parseInt(startupDaily[1], 10);
    const monthly = parseInt(startupMonthly[1].replace(/\s/g, ''), 10);
    
    if (daily > 0 && monthly > 0 && monthly === daily * 30) {
      return {
        dailyLimit: daily,
        monthlyLimit: monthly,
        note: null
      };
    }
  }

  return null;
}
  
// --- Sweego (JSON API) ---
if (name === 'Sweego') {
  let jsonData;
  try {
    jsonData = JSON.parse(text);
  } catch (err) {
    return null;
  }

  if (Array.isArray(jsonData)) {
    // Find the plan where plan.range_name = "Free"
    const freePlanEntry = jsonData.find(entry => 
      entry.plan && 
      entry.plan.range_name && 
      entry.plan.range_name.toLowerCase() === 'free'
    );
    
    if (freePlanEntry && freePlanEntry.features) {
      // Find the nb_emails feature with period = "day"
      const emailFeature = freePlanEntry.features.find(f => 
        f.name === 'nb_emails' && f.period === 'day'
      );
      
      if (emailFeature && emailFeature.value) {
        const daily = parseInt(emailFeature.value, 10);
        if (daily > 0) {
          return {
            dailyLimit: daily,
            monthlyLimit: daily * 30,
            estimated: 'monthly',
            note: null
          };
        }
      }
    }
  }
  
  return null;
}

// --- Maileroo ---
if (name === 'Maileroo') {
  // No daily cap is published: dailyLimit stays null
  const page = toPlain(text);

  // Pricing page: "Outbound Emails 3,000 /per month"
  const card = page.match(/Outbound\s*Emails\s*(\d[\d,]*)\s*\/\s*per\s*month/i);
  if (card) return { dailyLimit: null, monthlyLimit: num(card[1]), note: null };

  // Help page phrasing
  // Examples on page: "up to 3,000 outbound emails per month + 1,000 inbound emails"
  const monthlyOutbound =
    page.match(/up\s*to\s*(\d{1,3}(?:,\d{3})*)\s*outbound\s*emails?\s*(?:per|\/)\s*month/i) ||
    page.match(/(\d{1,3}(?:,\d{3})*)\s*outbound\s*emails?\s*(?:per|\/)\s*month/i);

  if (monthlyOutbound) {
    const monthly = parseInt(monthlyOutbound[1].replace(/,/g, ''), 10);
    // Daily = floor(monthly/30)
    return {
      dailyLimit: null,
      monthlyLimit: monthly,
      note: null
    };
  }

  // Fallback: generic monthly, but avoid matching the inbound figure by requiring "outbound" nearby
  const nearbyOutbound = page.match(/(\d{1,3}(?:,\d{3})*)\s*emails?\s*(?:per|\/)\s*month[^.]{0,80}?outbound/i);
  if (nearbyOutbound) {
    const monthly = parseInt(nearbyOutbound[1].replace(/,/g, ''), 10);
    return {
      dailyLimit: null,
      monthlyLimit: monthly,
      note: null
    };
  }

  // As a last resort, pick the smallest 4- or 3-digit monthly number that is not labeled inbound
  const allMonthly = [...page.matchAll(/(\d{3,4})\s*emails?\s*(?:per|\/)\s*month/ig)]
    .map(m => ({ n: parseInt(m[1], 10), raw: m[0] }))
    .filter(x => Number.isFinite(x.n) && !/inbound/i.test(x.raw));
  if (allMonthly.length) {
    const monthly = Math.min(...allMonthly.map(x => x.n));
    return {
      dailyLimit: null,
      monthlyLimit: monthly,
      note: null
    };
  }

  return null;
}
  
// Mailtrap specific (Email API/SMTP Free plan)
if (name === 'Mailtrap') {
  // Normalize whitespace for reliable regex
  const page = text.replace(/\s+/g, ' ');

  // Look for the Free card: "3,500 emails" and "- 150 emails/day"
  // Monthly limit
  const monthMatch =
    page.match(/Free[^]*?(\d{1,3}(?:,\d{3})*)\s*emails\b/i) ||  // "Free ... 3,500 emails"
    page.match(/Email\s*sending\s*limit\s*per\s*month\.*\s*(\d{1,3}(?:,\d{3})*)\b/i); // table: "3,500"

  // Daily limit
  const dayMatch =
    page.match(/-?\s*150\s*emails\s*\/?\s*day/i) || // "- 150 emails/day"
    page.match(/Email\s*sending\s*limit\s*per\s*day\.*\s*(\d{1,3})\b/i); // table: "150"

  if (monthMatch || dayMatch) {
    const monthly = monthMatch ? parseInt(monthMatch[1].replace(/,/g, ''), 10) : 3500;
    const daily = dayMatch
      ? (dayMatch[1] ? parseInt(dayMatch[1], 10) : 150) // handle the case where the whole match is used
      : Math.floor(monthly / 30);

    return {
      dailyLimit: daily,
      monthlyLimit: monthly,
      estimated: dayMatch ? null : 'daily',
      note: null
    };
  }

  return null;
}

// --- Postmark ---
if (name === 'Postmark') {
  const page = text.replace(/\s+/g, ' '); // robustifier les regex
  // 1) Ancrage explicite sur le palier gratuit
  const anchored =
    page.match(/free\s+developer\s+(?:plan|tier)[^]{0,200}?(\d{1,3})(?:\s*emails?)?\s*(?:per|a)\s*month/i);
  // 2) Motif direct "100 emails per month"
  const direct = page.match(/\b(100)\s*emails?\s*(?:per|a)\s*month\b/i);

  let monthly = null;
  if (anchored) monthly = parseInt(anchored[1], 10);
  else if (direct) monthly = parseInt(direct[1], 10);

  // 3) Garde-fou: ignorer des gros volumes payants
  if (!monthly) {
    const loose = page.match(/\b(\d{1,3}(?:,\d{3})?)\s*emails?\s*(?:per|a)\s*month\b/i);
    if (loose) {
      const n = parseInt(loose[1].replace(/,/g, ''), 10);
      if (n > 0 && n <= 1000) monthly = n; // n=100 attendu pour Postmark
    }
  }

  if (monthly && monthly > 0) {
    return {
      dailyLimit: null,              // no daily cap on the free plan
      monthlyLimit: monthly,
      note: 'Free Developer plan'
    };
  }
  return null;
}

// --- SendPulse ---
  if (name === 'SendPulse') {
    // Look for "Free" and a monthly number near it
    const monthMatch =
      text.match(/(\d{1,3}(?:,\d{3})*)\s*emails?\s*Free/i) ||
      text.match(/Free[^]*?(\d{1,3}(?:,\d{3})*)\s*emails?/i);
    if (monthMatch) {
      const monthly = parseInt(monthMatch[1].replace(/,/g, ''), 10);
      if (monthly > 0) {
        const daily = Math.floor(monthly / 30);
        return { dailyLimit: daily, monthlyLimit: monthly, estimated: 'daily', note: null };
      }
    }
    return null;
  }

  // --- Mailgun ---
  if (name === 'Mailgun') {
    const dailyMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s*emails?\s*(?:per|\/)\s*day\b/i);
    if (dailyMatch) {
      const daily = parseInt(dailyMatch[1].replace(/,/g, ''), 10);
      if (daily > 0) {
        return { dailyLimit: daily, monthlyLimit: daily * 30, estimated: 'monthly', note: null };
      }
    }
    return null;
  }
  
// --- MailerSend ---
if (name === 'MailerSend') {
  const page = text.replace(/\s+/g, ' ');

  // Strategy 1: Target the table structure "Free plan Emails/month 500"
  const tableMatch = page.match(/Free\s+plan[^]*?Emails?\s*\/?\s*month[^]*?(\d+)/i);
  
  if (tableMatch) {
    const monthly = parseInt(tableMatch[1], 10);
    if (monthly === 500) {
      return {
        dailyLimit: 100,  // Explicitly stated in the help page
        monthlyLimit: monthly,
        note: null
      };
    }
  }

  // Strategy 2: Look for "500 emails a month" in Free plan description
  const freePlanMatch = page.match(/Free\s+plan[^]{0,200}?(\d+)\s+emails?\s+(?:a|per)\s+month/i);
  
  if (freePlanMatch) {
    const monthly = parseInt(freePlanMatch[1], 10);
    if (monthly > 0 && monthly <= 1000) {
      return {
        dailyLimit: 100,
        monthlyLimit: monthly,
        note: null
      };
    }
  }

  // Strategy 3: Look for daily limit mention
  const dailyMatch = page.match(/daily\s+limit\s+of\s+(\d+)\s+emails?/i);
  const monthlyFallback = page.match(/(\d+)\s+emails?\s+(?:a|per)\s+month/i);
  
  if (dailyMatch && monthlyFallback) {
    const daily = parseInt(dailyMatch[1], 10);
    const monthly = parseInt(monthlyFallback[1], 10);
    
    if (daily === 100 && monthly === 500) {
      return {
        dailyLimit: daily,
        monthlyLimit: monthly,
        note: null
      };
    }
  }

  return null;
}

// --- Resend ---
if (name === 'Resend') {
  // Normaliser les espaces pour fiabiliser les regex
  const page = toPlain(text);

  // 1) Mensuel: ancrer sur "Free" puis capter "X,XXX emails / mo" ou "per month"
  const freeMonthlyMatch =
    page.match(/Free[^]{0,300}?(\d{1,3}(?:,\d{3})*)\s*emails?\s*(?:\/\s*mo|\/\s*month|per\s*(?:month|mo))\b/i);

  // 2) Quotidien: ligne "Daily Limit" => premier nombre qui suit (colonne Free)
  const dailyMatch =
    page.match(/Daily\s*Limit[^0-9]{0,50}(\d{2,3})\b/i);

  if (dailyMatch && freeMonthlyMatch) {
    const daily = parseInt(dailyMatch[1], 10);
    const monthly = parseInt(freeMonthlyMatch[1].replace(/,/g, ''), 10);
    if (daily > 0 && monthly > 0) {
      return { dailyLimit: daily, monthlyLimit: monthly, note: null };
    }
  }

  // 3) Secours: si le quotidien manque, calculer 100 = 3000/30 quand le mensuel est trouvé
  if (freeMonthlyMatch) {
    const monthly = parseInt(freeMonthlyMatch[1].replace(/,/g, ''), 10);
    if (monthly > 0) {
      return { dailyLimit: Math.floor(monthly / 30), monthlyLimit: monthly, estimated: 'daily', note: null };
    }
  }

  // 4) Secours large: accepter "X,XXX emails / mo" sans ancrage Free et choisir la plus petite valeur raisonnable
  const allMonthly = [...page.matchAll(/(\d{1,3}(?:,\d{3})*)\s*emails?\s*(?:\/\s*mo|\/\s*month|per\s*(?:month|mo))\b/ig)]
    .map(m => parseInt(m[1].replace(/,/g, ''), 10))
    .filter(n => Number.isFinite(n));
  if (allMonthly.length) {
    const monthly = Math.min(...allMonthly);
    if (monthly > 0 && monthly <= 5000) {
      return { dailyLimit: Math.floor(monthly / 30), monthlyLimit: monthly, estimated: 'daily', note: null };
    }
  }

  return null;
}

// --- SMTP2GO (FIXED) ---
  if (name === 'SMTP2GO') {
    // Accept both "/ mo" and "per month", and capture daily if present
    const monthMatch =
      text.match(/(\d{1,3}(?:,\d{3})*)\s*emails?\s*(?:\/|\bper\b)\s*(?:month|mo)\b/i);
    const dayMatch =
      text.match(/(\d{1,3}(?:,\d{3})*)\s*emails?\s*(?:\/|\bper\b)\s*day\b/i);

    if (monthMatch && dayMatch) {
      const monthly = parseInt(monthMatch[1].replace(/,/g, ''), 10);
      const daily = parseInt(dayMatch[1].replace(/,/g, ''), 10);
      // Sanity: free plan neighborhood
      if (monthly >= 900 && monthly <= 1100 && daily >= 150 && daily <= 250) {
        return { dailyLimit: daily, monthlyLimit: monthly, note: null };
      }
    }

    if (monthMatch) {
      const monthly = parseInt(monthMatch[1].replace(/,/g, ''), 10);
      if (monthly >= 900 && monthly <= 1100) {
        // If daily wasn't found, default to known free-plan daily cap (200)
        return { dailyLimit: 200, monthlyLimit: monthly, note: null };
      }
    }

    // Explicit "Free Plan ... 1,000 ... per month" variant
    const freePlanMonthly =
      text.match(/free\s+plan[^]*?(\d{1,3}(?:,\d{3})*)\s*emails?[^]*?(?:month|mo)\b/i);
    if (freePlanMonthly) {
      const monthly = parseInt(freePlanMonthly[1].replace(/,/g, ''), 10);
      if (monthly >= 900 && monthly <= 1100) {
        return { dailyLimit: 200, monthlyLimit: monthly, note: null };
      }
    }

    if (dayMatch) {
      const daily = parseInt(dayMatch[1].replace(/,/g, ''), 10);
      if (daily >= 150 && daily <= 250) {
        return { dailyLimit: daily, monthlyLimit: 1000, note: null };
      }
    }

    return null;
  }

  // --- Brevo (Sendinblue) ---
  if (name === 'Brevo (Sendinblue)') {
    const dailyMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s+emails?\s+per\s+day\b/i);
    if (dailyMatch) {
      const daily = parseInt(dailyMatch[1].replace(/,/g, ''), 10);
      if (daily > 0) {
        return { dailyLimit: daily, monthlyLimit: daily * 30, estimated: 'monthly', note: null };
      }
    }
    return null;
  }

  // --- Mailjet ---
  if (name === 'Mailjet') {
    const dailyMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s+emails?\s*(?:per|\/)\s*day\b/i);
    const monthMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s+emails?\s*(?:per|\/)\s*month\b/i);
    if (dailyMatch) {
      const daily = parseInt(dailyMatch[1].replace(/,/g, ''), 10);
      const monthly = monthMatch ? parseInt(monthMatch[1].replace(/,/g, ''), 10) : daily * 30;
      if (daily > 0 && monthly > 0) {
        return { dailyLimit: daily, monthlyLimit: monthly, estimated: monthMatch ? null : 'monthly', note: null };
      }
    }
    return null;
  }

  // Default: no extraction
  return null;
}

async function fetchWithHeaders(url, opts = {}) {
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    ...(opts.headers || {})
  };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = opts.timeoutMs ?? 15000;
  let timeoutId = null;
  if (controller) {
    timeoutId = setTimeout(() => controller.abort(), timeout);
  }

  try {
    const res = await fetch(url, {
      headers,
      signal: controller ? controller.signal : undefined,
      redirect: 'follow'
    });
    return res;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function scrapeService(service) {
  try {
    console.log(`📧 ${service.name}`);
    console.log(` → Fetching ${service.url}...`);
    const response = await fetchWithHeaders(service.url, { timeoutMs: 15000 });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    let data = extractFromText(await response.text(), service.name);

    // SMTP2GO: if the pricing page fails, try the support article about the free plan
    if (!data && service.name === 'SMTP2GO') {
      console.log(' → Primary failed, trying support article...');
      const alt = await fetchWithHeaders('https://support.smtp2go.com/hc/en-gb/articles/223087947-Free-Plan', { timeoutMs: 15000 });
      if (alt.ok) data = extractFromText(await alt.text(), service.name);
    }

    if (!data) {
      console.log(' ⚠️ Could not extract data, keeping last known values');
      return null;
    }

    console.log(` ✓ Scraped: ${data.dailyLimit ?? 'no cap'}/day, ${data.monthlyLimit}/month`);
    return {
      dailyLimit: data.dailyLimit,
      monthlyLimit: data.monthlyLimit,
      estimated: data.estimated || null
    };
  } catch (error) {
    console.log(` ✗ Error: ${error.message}`);
    return null;
  }
}

async function scrapeAll() {
  console.log('🚀 Starting email service scraper\n');

  const previousData = loadPreviousData();
  const now = new Date().toISOString();
  const results = [];

  for (const service of servicesToScrape) {
    const curated = fallbackData.find(f => f.name === service.name) || {};
    const previous = previousData.find(p => p.name === service.name);
    const scraped = await scrapeService(service);

    let entry;
    if (scraped) {
      entry = { ...scraped, lastScraped: now, scrapedSuccessfully: true };
    } else if (previous) {
      // Keep the last known values rather than a hardcoded snapshot
      entry = {
        dailyLimit: previous.dailyLimit ?? null,
        monthlyLimit: previous.monthlyLimit,
        estimated: previous.estimated || null,
        lastScraped: previous.lastScraped || null,
        scrapedSuccessfully: false
      };
    } else {
      entry = {
        dailyLimit: curated.dailyLimit ?? null,
        monthlyLimit: curated.monthlyLimit,
        estimated: curated.estimated || null,
        lastScraped: FALLBACK_VERIFIED,
        scrapedSuccessfully: false
      };
    }

    entry = { name: service.name, url: curated.url || service.url, ...entry };

    // Change tracking
    if (previous) {
      const changed =
        (previous.dailyLimit ?? null) !== entry.dailyLimit ||
        previous.monthlyLimit !== entry.monthlyLimit;
      if (changed) {
        console.log(`🔄 CHANGE DETECTED: ${service.name}`);
        console.log(`   ${previous.dailyLimit}/day, ${previous.monthlyLimit}/month → ${entry.dailyLimit}/day, ${entry.monthlyLimit}/month`);
        entry.lastChanged = now;
        entry.previousMonthlyLimit = previous.monthlyLimit;
      } else {
        entry.lastChanged = previous.lastChanged || null;
        entry.previousMonthlyLimit = previous.previousMonthlyLimit ?? null;
      }
    } else {
      entry.lastChanged = null; // first appearance is not a change
      entry.previousMonthlyLimit = null;
    }

    results.push(entry);
    await new Promise(resolve => setTimeout(resolve, 2000)); // polite delay
  }

  results.sort((a, b) => b.monthlyLimit - a.monthlyLimit || a.name.localeCompare(b.name));
  fs.writeFileSync('data.json', JSON.stringify(results, null, 2) + '\n');

  console.log('\n═══════════════════════════════════════');
  console.log(`✅ ${results.length} services`);
  console.log(' - scraped now: ' + results.filter(r => r.scrapedSuccessfully).length);
  console.log(' - last known / curated values: ' + results.filter(r => !r.scrapedSuccessfully).length);
}

if (require.main === module) {
  scrapeAll().catch(error => {
    // data.json is left untouched: the previous version stays online
    console.error('Fatal error:', error);
    process.exitCode = 1;
  });
}

module.exports = { extractFromText };
