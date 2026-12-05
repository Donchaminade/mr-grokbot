<?php
declare(strict_types=1);
// Usage : php bin/generate-key.php   → affiche une APP_KEY (à coller dans .env)
echo 'APP_KEY=' . base64_encode(random_bytes(SODIUM_CRYPTO_SECRETBOX_KEYBYTES)) . "\n";
