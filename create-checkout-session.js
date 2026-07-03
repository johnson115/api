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

export default async function handler(req, res) {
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
