<?php

return [
    /*
     | Payments are switched off: every course is free and open, and no price or payment is shown.
     | Set PAYMENTS_ENABLED=true in .env to turn charging back on later.
     */
    'payments_enabled' => (bool) env('PAYMENTS_ENABLED', false),

    /** How many classmates must review a peer-graded assignment before its grade is final. */
    'peer_reviews_required' => (int) env('PEER_REVIEWS_REQUIRED', 3),
];
