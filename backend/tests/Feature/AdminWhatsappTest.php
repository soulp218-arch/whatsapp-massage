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

        // Customer registers -> gets 7-Day Free Trial automatically
        $reg = $this->postJson('/api/auth/register', [
            'name' => 'New Customer',
            'email' => 'new@example.com',
            'password' => 'secret123',
        ])->assertCreated()
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonPath('subscription.plan_name', '7-Day Free Trial')
            ->assertJsonPath('subscription.remaining_credits', 50);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('token')];

        // Customer cannot access Super Admin routes
        $this->withHeaders($headers)->getJson('/api/admin/overview')->assertForbidden();
        $this->withHeaders($headers)->getJson('/api/whatsapp/settings')->assertForbidden();

        // Customer creates own client and sends 1-click message (consumes 1 credit)
        $clientRes = $this->withHeaders($headers)->postJson('/api/clients', [
            'name' => 'Customer Lead',
            'phone' => '9876543210',
        ])->assertCreated();

        $this->withHeaders($headers)
            ->postJson('/api/whatsapp/send/' . $clientRes->json('data.id'))
            ->assertOk()
            ->assertJsonPath('subscription.remaining_credits', 49);

        // Customer upgrades via Razorpay demo checkout
        $order = $this->withHeaders($headers)->postJson('/api/billing/razorpay/order', [
            'plan_id' => $basic->id,
        ])->assertOk()
            ->assertJsonPath('demo_mode', true);

        $this->withHeaders($headers)->postJson('/api/billing/razorpay/verify', [
            'razorpay_order_id' => $order->json('order_id'),
            'demo_mode' => true,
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
        for ($i = 1; $i <= 11; $i++) {
            $c = Client::create([
                'user_id' => $login->json('user.id'),
                'name' => "Client {$i}",
                'phone' => "98000000{$i}",
                'status' => 'active',
            ]);
            $ids[] = $c->id;
        }

        $this->withHeaders($headers)->postJson('/api/whatsapp/send-bulk', [
            'client_ids' => $ids,
            'template_name' => 'offer_update',
        ])->assertStatus(202)
            ->assertJsonPath('queued', true);

        Queue::assertPushed(SendWhatsappMessageJob::class, 11);
    }
}
