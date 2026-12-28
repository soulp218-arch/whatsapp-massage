<?php

namespace Tests\Feature;

use App\Jobs\SendWhatsappMessageJob;
use App\Models\Client;
use App\Models\Plan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class AdminWhatsappTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_requests_are_rejected(): void
    {
        $this->getJson('/api/clients')->assertUnauthorized();
        $this->getJson('/api/dashboard/stats')->assertUnauthorized();
    }

    public function test_customer_signup_free_trial_quota_and_razorpay_upgrade(): void
    {
        Plan::create([
            'name' => '7-Day Free Trial',
            'slug' => 'free-trial',
            'price_inr' => 0,
            'duration_days' => 7,
            'total_credits' => 50,
            'daily_limit' => 10,
            'is_trial' => true,
            'is_active' => true,
            'sort_order' => 1,
        ]);

        $basic = Plan::create([
            'name' => 'Basic Plan',
            'slug' => 'basic-plan',
            'price_inr' => 1499,
            'duration_days' => 30,
            'total_credits' => 1000,
            'daily_limit' => 200,
            'is_trial' => false,
            'is_active' => true,
            'sort_order' => 2,
        ]);

        // Customer registers -> starts with No Active Plan until they choose API & claim trial
        $reg = $this->postJson('/api/auth/register', [
            'name' => 'New Customer',
            'email' => 'new@example.com',
            'password' => 'secret123',
        ])->assertCreated()
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonPath('subscription.status', 'none')
            ->assertJsonPath('subscription.has_claimed_trial', false);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('token')];

        // Customer chooses Platform API and claims 7-Day Free Trial
        $this->withHeaders($headers)->postJson('/api/billing/claim-trial', [
            'api_mode' => 'platform',
        ])->assertOk()
            ->assertJsonPath('subscription.plan_name', '7-Day Free Trial')
            ->assertJsonPath('subscription.remaining_credits', 50);

        // Customer cannot access Super Admin routes
        $this->withHeaders($headers)->getJson('/api/admin/overview')->assertForbidden();
        $this->withHeaders($headers)->getJson('/api/whatsapp/settings')->assertForbidden();

        // Configure live Meta Cloud API (fake HTTP) so customer can send
        \App\Models\WhatsappSetting::current()->update([
            'provider' => 'meta_cloud',
            'phone_number_id' => '1234567890',
            'access_token' => 'fake_meta_token',
        ]);
        \Illuminate\Support\Facades\Http::fake([
            'https://graph.facebook.com/*' => \Illuminate\Support\Facades\Http::response([
                'messages' => [['id' => 'wamid.test123']],
            ], 200),
        ]);

        // Customer creates own client and sends 1-click message (consumes 1 credit)
        $clientRes = $this->withHeaders($headers)->postJson('/api/clients', [
            'name' => 'Customer Lead',
            'phone' => '9876543210',
        ])->assertCreated();

        $this->withHeaders($headers)
            ->postJson('/api/whatsapp/send/' . $clientRes->json('data.id'))
            ->assertOk()
            ->assertJsonPath('subscription.remaining_credits', 49);

        // Unconfigured Razorpay must reject unverified order creation
        $this->withHeaders($headers)->postJson('/api/billing/razorpay/order', [
            'plan_id' => $basic->id,
        ])->assertStatus(422);

        // Configure Razorpay keys and verify real HMAC-SHA256 payment signature
        \App\Models\WhatsappSetting::current()->update([
            'razorpay_key_id' => 'rzp_test_key',
            'razorpay_key_secret' => 'rzp_test_secret_123',
        ]);
        \Illuminate\Support\Facades\Http::fake([
            'https://api.razorpay.com/v1/orders' => \Illuminate\Support\Facades\Http::response([
                'id' => 'order_real_123',
            ], 200),
        ]);

        $order = $this->withHeaders($headers)->postJson('/api/billing/razorpay/order', [
            'plan_id' => $basic->id,
        ])->assertOk()
            ->assertJsonPath('demo_mode', false)
            ->assertJsonPath('order_id', 'order_real_123');

        $paymentId = 'pay_real_456';
        $signature = hash_hmac('sha256', 'order_real_123|' . $paymentId, 'rzp_test_secret_123');

        $this->withHeaders($headers)->postJson('/api/billing/razorpay/verify', [
            'razorpay_order_id' => $order->json('order_id'),
            'razorpay_payment_id' => $paymentId,
            'razorpay_signature' => $signature,
        ])->assertOk()
            ->assertJsonPath('subscription.plan_name', 'Basic Plan')
            ->assertJsonPath('subscription.remaining_credits', 1000);
    }

    public function test_super_admin_flow_and_bulk_queue(): void
    {
        User::create([
            'name' => 'Super Admin',
            'email' => 'admin@example.com',
            'role' => 'super_admin',
            'password' => Hash::make('admin123'),
        ]);

        $login = $this->postJson('/api/auth/login', [
            'email' => 'admin@example.com',
            'password' => 'admin123',
        ])->assertOk()
            ->assertJsonPath('user.role', 'super_admin');

        $headers = ['Authorization' => 'Bearer ' . $login->json('token')];

        $this->withHeaders($headers)->getJson('/api/admin/overview')->assertOk();
        $this->withHeaders($headers)->getJson('/api/admin/users')->assertOk();
        $this->withHeaders($headers)->putJson('/api/whatsapp/settings', [
            'provider' => 'custom',
            'api_url' => 'https://example.com/wa/send',
            'access_token' => 'secret-key',
            'default_country_code' => '91',
            'quick_message' => 'Hi {{name}}, welcome!',
            'razorpay_key_id' => 'rzp_test_123',
        ])->assertOk()
            ->assertJsonPath('data.razorpay_key_id', 'rzp_test_123');

        Queue::fake();
        $ids = [];
        for ($i = 1; $i <= 101; $i++) {
            $c = Client::create([
                'user_id' => $login->json('user.id'),
                'name' => "Client {$i}",
                'phone' => '980000' . str_pad((string) $i, 4, '0', STR_PAD_LEFT),
                'status' => 'active',
            ]);
            $ids[] = $c->id;
        }

        $this->withHeaders($headers)->postJson('/api/whatsapp/send-bulk', [
            'client_ids' => $ids,
            'template_name' => 'offer_update',
        ])->assertStatus(202)
            ->assertJsonPath('queued', true);

        Queue::assertPushed(SendWhatsappMessageJob::class, 101);
    }
}
