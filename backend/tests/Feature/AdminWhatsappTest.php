<?php

namespace Tests\Feature;

use App\Jobs\SendWhatsappMessageJob;
use App\Models\Client;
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

    public function test_login_and_authenticated_client_and_whatsapp_flow(): void
    {
        User::create([
            'name' => 'Admin',
            'email' => 'admin@example.com',
            'password' => Hash::make('admin123'),
        ]);

        // Invalid login fails
        $this->postJson('/api/auth/login', [
            'email' => 'admin@example.com',
            'password' => 'wrong-pass',
        ])->assertUnauthorized();

        // Valid login returns token
        $login = $this->postJson('/api/auth/login', [
            'email' => 'admin@example.com',
            'password' => 'admin123',
        ])->assertOk();

        $token = $login->json('token');
        $this->assertNotEmpty($token);

        $headers = ['Authorization' => "Bearer {$token}"];

        // 1. Create client
        $create = $this->withHeaders($headers)->postJson('/api/clients', [
            'name' => 'Amit Patel',
            'phone' => '9876543210',
            'company' => 'Patel Mart',
            'status' => 'active',
        ]);

        $create->assertCreated()
            ->assertJsonPath('data.name', 'Amit Patel');

        $clientId = $create->json('data.id');

        // 2. 1-Click WhatsApp send (defaults to Test Mode -> simulated)
        $send = $this->withHeaders($headers)->postJson("/api/whatsapp/send/{$clientId}");
        $send->assertOk()
            ->assertJsonPath('data.status', 'simulated')
            ->assertJsonPath('data.phone', '919876543210');

        // 3. Dashboard stats & logs reflect the client and message
        $this->withHeaders($headers)->getJson('/api/dashboard/stats')
            ->assertOk()
            ->assertJsonPath('total_clients', 1)
            ->assertJsonPath('sent_messages', 1);

        $this->withHeaders($headers)->getJson('/api/whatsapp/logs')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        // 4. Export CSV works
        $this->withHeaders($headers)->get('/api/clients/export')
            ->assertOk()
            ->assertHeader('content-type', 'text/csv; charset=UTF-8');

        // 5. Update WhatsApp settings with Meta template
        $this->withHeaders($headers)->putJson('/api/whatsapp/settings', [
            'provider' => 'custom',
            'api_url' => 'https://example.com/wa/send',
            'access_token' => 'secret-key',
            'default_country_code' => '91',
            'quick_message' => 'Hi {{name}}, welcome!',
            'default_template_name' => 'offer_update',
            'default_template_lang' => 'en_US',
        ])->assertOk()
            ->assertJsonPath('data.provider', 'custom')
            ->assertJsonPath('data.has_token', true)
            ->assertJsonPath('data.default_template_name', 'offer_update');

        // 6. Bulk > 10 clients dispatches background queue jobs
        Queue::fake();
        $ids = [];
        for ($i = 1; $i <= 11; $i++) {
            $c = Client::create([
                'name' => "Client {$i}",
                'phone' => "98000000{$i}",
                'status' => 'active',
            ]);
            $ids[] = $c->id;
        }

        $this->withHeaders($headers)->postJson('/api/whatsapp/send-bulk', [
            'client_ids' => $ids,
            'template_name' => 'offer_update',
            'template_lang' => 'en_US',
        ])->assertStatus(202)
            ->assertJsonPath('queued', true)
            ->assertJsonPath('total', 11);

        Queue::assertPushed(SendWhatsappMessageJob::class, 11);

        // 7. Logout revokes token
        $this->withHeaders($headers)->postJson('/api/auth/logout')->assertOk();
    }
}
