<?php
declare(strict_types=1);

use App\Controllers\{AuthController, NewsletterController, PublicController, RegistrationController};
use App\Controllers\Admin\{AdminController, ContentController, UploadController};
use App\Router;

$r = new Router();

// --- Public ---
$r->add('GET', '/health', [PublicController::class, 'health']);
$r->add('GET', '/settings', [PublicController::class, 'settings']);
$r->add('GET', '/astuces', [PublicController::class, 'astuces']);
$r->add('GET', '/astuces/{slug}', [PublicController::class, 'astuce']);
$r->add('GET', '/formations', [PublicController::class, 'formations']);
$r->add('GET', '/formations/{slug}', [PublicController::class, 'formation']);
$r->add('GET', '/sitemap.xml', [PublicController::class, 'sitemap']);

// --- Newsletter ---
$r->add('POST', '/newsletter/subscribe', [NewsletterController::class, 'subscribe'], ['limit' => ['newsletter_subscribe', 6, 3600]]);
$r->add('POST', '/newsletter/confirm', [NewsletterController::class, 'confirm'], ['limit' => ['newsletter_confirm', 20, 3600]]);
$r->add('POST', '/newsletter/unsubscribe', [NewsletterController::class, 'unsubscribe'], ['limit' => ['newsletter_unsub', 20, 3600]]);

// --- Compte ---
$r->add('GET', '/auth/me', [AuthController::class, 'me']);
$r->add('POST', '/auth/register', [AuthController::class, 'register'], ['limit' => ['register', 6, 3600]]);
$r->add('POST', '/auth/login', [AuthController::class, 'login'], ['limit' => ['login', 20, 600]]);
$r->add('POST', '/auth/logout', [AuthController::class, 'logout'], ['auth' => 'user']);
$r->add('POST', '/auth/verify-email', [AuthController::class, 'verifyEmail'], ['limit' => ['verify_email', 20, 3600]]);
$r->add('POST', '/auth/resend-verification', [AuthController::class, 'resendVerification'], ['auth' => 'user']);
$r->add('POST', '/auth/forgot-password', [AuthController::class, 'forgotPassword'], ['limit' => ['forgot', 8, 3600]]);
$r->add('POST', '/auth/reset-password', [AuthController::class, 'resetPassword'], ['limit' => ['reset', 10, 3600]]);
$r->add('POST', '/auth/change-password', [AuthController::class, 'changePassword'], ['auth' => 'user']);
$r->add('PATCH', '/auth/profile', [AuthController::class, 'updateProfile'], ['auth' => 'user']);
$r->add('DELETE', '/auth/account', [AuthController::class, 'deleteAccount'], ['auth' => 'user']);
$r->add('POST', '/auth/2fa/setup', [AuthController::class, 'twoFactorSetup'], ['auth' => 'user']);
$r->add('POST', '/auth/2fa/enable', [AuthController::class, 'twoFactorEnable'], ['auth' => 'user']);
$r->add('POST', '/auth/2fa/disable', [AuthController::class, 'twoFactorDisable'], ['auth' => 'user']);

// --- Inscriptions (utilisateur connecté) ---
$r->add('GET', '/me/registrations', [RegistrationController::class, 'mine'], ['auth' => 'user']);
$r->add('POST', '/formations/{slug}/register', [RegistrationController::class, 'register'], ['auth' => 'user']);
$r->add('DELETE', '/registrations/{id}', [RegistrationController::class, 'cancel'], ['auth' => 'user']);

// --- Administration (rôle admin obligatoire) ---
$adm = ['auth' => 'admin'];
$r->add('GET', '/admin/stats', [AdminController::class, 'stats'], $adm);
$r->add('GET', '/admin/users', [AdminController::class, 'users'], $adm);
$r->add('PATCH', '/admin/users/{id}', [AdminController::class, 'userUpdate'], $adm);
$r->add('POST', '/admin/users/{id}/revoke-sessions', [AdminController::class, 'userRevokeSessions'], $adm);
$r->add('DELETE', '/admin/users/{id}', [AdminController::class, 'userDelete'], $adm);
$r->add('GET', '/admin/audit', [AdminController::class, 'audit'], $adm);
$r->add('GET', '/admin/audit.csv', [AdminController::class, 'auditCsv'], $adm);
$r->add('GET', '/admin/settings', [AdminController::class, 'settings'], $adm);
$r->add('PUT', '/admin/settings', [AdminController::class, 'settingsUpdate'], $adm);
$r->add('GET', '/admin/subscribers', [AdminController::class, 'subscribers'], $adm);
$r->add('GET', '/admin/subscribers.csv', [AdminController::class, 'subscribersCsv'], $adm);
$r->add('DELETE', '/admin/subscribers/{id}', [AdminController::class, 'subscriberDelete'], $adm);
$r->add('GET', '/admin/outbox', [AdminController::class, 'outbox'], $adm);
$r->add('POST', '/admin/outbox/flush', [AdminController::class, 'outboxFlush'], $adm);
$r->add('GET', '/admin/astuces', [ContentController::class, 'astucesList'], $adm);
$r->add('POST', '/admin/astuces', [ContentController::class, 'astuceSave'], $adm);
$r->add('GET', '/admin/astuces/{id}', [ContentController::class, 'astuceGet'], $adm);
$r->add('PUT', '/admin/astuces/{id}', [ContentController::class, 'astuceSave'], $adm);
$r->add('DELETE', '/admin/astuces/{id}', [ContentController::class, 'astuceDelete'], $adm);
$r->add('GET', '/admin/formations', [ContentController::class, 'formationsList'], $adm);
$r->add('POST', '/admin/formations', [ContentController::class, 'formationSave'], $adm);
$r->add('GET', '/admin/formations/{id}', [ContentController::class, 'formationGet'], $adm);
$r->add('PUT', '/admin/formations/{id}', [ContentController::class, 'formationSave'], $adm);
$r->add('DELETE', '/admin/formations/{id}', [ContentController::class, 'formationDelete'], $adm);
$r->add('GET', '/admin/registrations', [ContentController::class, 'registrations'], $adm);
$r->add('GET', '/admin/registrations.csv', [ContentController::class, 'registrationsCsv'], $adm);
$r->add('DELETE', '/admin/registrations/{id}', [ContentController::class, 'registrationCancel'], $adm);
$r->add('POST', '/admin/uploads', [UploadController::class, 'image'], $adm);

return $r;
