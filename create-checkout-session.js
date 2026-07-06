// Serverless endpoint for Stripe Checkout (runs on Vercel).
// The secret key is read from the STRIPE_SECRET_KEY env var and NEVER
// exposed to the frontend.
//
// Setup:
//   1) npm install stripe
//   2) Add STRIPE_SECRET_KEY (sk_test_... or sk_live_...) in
//      Vercel -> Project -> Settings -> Environment Variables

import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// The frontend lives on a different origin than this API, so we must send
// CORS headers or the browser will block the request. Add every origin your
// frontend is served from (local dev + production domain).
const ALLOWED_ORIGINS = [
    'http://127.0.0.1:5500',
    'http://localhost:5500',
    'https://cvpresto.amennoomen.com',
    'https://www.cvpresto.amennoomen.com',
];

function applyCors(req, res) {
    const origin = req.headers.origin;
    // Check if origin is allowed or if it's a local test origin
    if (origin && ALLOWED_ORIGINS.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
    }
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400'); // Cache preflight for 24 hours
}

export default async function handler(req, res) {
    // 1. Always apply CORS headers first
    applyCors(req, res);

    // 2. Handle Browser preflight OPTIONS request immediately with headers intact
    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const origin = req.headers.origin || `https://${req.headers.host}`;

        const session = await stripe.checkout.sessions.create({
            mode: 'payment',
            line_items: [
                {
                    price_data: {
                        currency: 'eur',
                        product_data: {
                            name: 'PrestoCV - Professional Italian CV',
                        },
                        unit_amount: 199, // €1.99
                    },
                    quantity: 1,
                },
            ],
            // Redirect back to your custom domain application view instead of a dead success.html
            success_url: `${origin}/index.html?paid=1#preview`,
            cancel_url: `${origin}/index.html#preview`,
        });

        return res.status(200).json({ url: session.url });
    } catch (error) {
        console.error('Stripe Session Error:', error);
        return res.status(500).json({ error: error.message });
    }
}
export default async function handler(req, res) {
    applyCors(req, res);

    // Browser preflight request
    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        // Where to send the user back after payment. Prefer the caller's origin
        // (the frontend), falling back to this API's own host.
        const origin = req.headers.origin || `https://${req.headers.host}`;

        const session = await stripe.checkout.sessions.create({
            mode: 'payment',
            line_items: [
                {
                    price_data: {
                        currency: 'eur',
                        product_data: {
                            name: 'PrestoCV - Professional Italian CV',
                        },
                        unit_amount: 199, // €1.99 in cents -> change to your price
                    },
                    quantity: 1,
                },
            ],
            success_url: `${origin}/success.html?paid=1`,
            cancel_url: `${origin}/cancel.html`,
        });

        return res.status(200).json({ url: session.url });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
}
