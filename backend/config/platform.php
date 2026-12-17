<?php

return [
    /*
     | Payments are switched off: every course is free and open, and no price or payment is shown.
     | Set PAYMENTS_ENABLED=true in .env to turn charging back on later.
     */
    'payments_enabled' => (bool) env('PAYMENTS_ENABLED', false),
];
