<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\User;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use App\Models\WhatsappTemplate;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Admin User
        User::updateOrCreate(
            ['email' => 'admin@example.com'],
            [
                'name' => 'Admin',
                'password' => Hash::make('admin123'),
            ]
        );

        // 2. Default Settings
        $settings = WhatsappSetting::current();
        $settings->update([
            'provider' => 'test',
            'business_name' => 'Acme Digital Studio',
            'default_country_code' => '91',
            'quick_message' => 'Hello {{name}}, thanks for connecting with Acme Digital Studio! Here is our latest update.',
            'default_template_name' => 'welcome_offer',
            'default_template_lang' => 'en_US',
            'sms_provider' => 'test',
            'sms_auto_fallback' => true,
        ]);

        // 3. Dummy Clients
        $dummyClients = [
            ['name' => 'Rahul Sharma', 'phone' => '919876543210', 'email' => 'rahul@example.com', 'status' => 'active'],
            ['name' => 'Priya Verma', 'phone' => '919812345678', 'email' => 'priya@example.com', 'status' => 'active'],
            ['name' => 'Amit Patel', 'phone' => '919823456789', 'email' => null, 'status' => 'active'],
            ['name' => 'Neha Gupta', 'phone' => '919834567890', 'email' => 'neha@example.com', 'status' => 'active'],
            ['name' => 'Vikram Singh', 'phone' => '919845678901', 'email' => null, 'status' => 'active'],
            ['name' => 'Anjali Mehta', 'phone' => '919856789012', 'email' => 'anjali@example.com', 'status' => 'active'],
            ['name' => 'Rohan Joshi', 'phone' => '919867890123', 'email' => null, 'status' => 'active'],
            ['name' => 'Pooja Nair', 'phone' => '919878901234', 'email' => 'pooja@example.com', 'status' => 'active'],
            ['name' => 'Karan Malhotra', 'phone' => '919889012345', 'email' => null, 'status' => 'active'],
            ['name' => 'Sneha Kulkarni', 'phone' => '919890123456', 'email' => 'sneha@example.com', 'status' => 'active'],
            ['name' => 'Arjun Reddy', 'phone' => '919701234567', 'email' => null, 'status' => 'inactive'],
            ['name' => 'Simran Kaur', 'phone' => '919712345678', 'email' => 'simran@example.com', 'status' => 'inactive'],
        ];

        $clients = [];
        foreach ($dummyClients as $row) {
            $clients[] = Client::updateOrCreate(['phone' => $row['phone']], $row);
        }

        // 4. Dummy WhatsApp Templates
        $templates = [
            [
                'name' => 'welcome_offer',
                'category' => 'MARKETING',
                'language' => 'en_US',
                'variable_type' => 'number',
                'header_type' => 'text',
                'header_text' => 'Exclusive Welcome Offer',
                'is_limited_offer' => true,
                'offer_text' => 'Limited-time 20% OFF! Ends soon.',
                'body' => 'Hello {{1}}, welcome to Acme Digital Studio! Use code {{2}} to get 20% off your first order.',
                'footer' => 'Reply STOP to unsubscribe',
                'buttons' => [
                    ['type' => 'COPY_CODE', 'text' => 'Copy Offer Code', 'value' => 'SAVE20'],
                    ['type' => 'URL', 'text' => 'Shop Now', 'value' => 'https://example.com/shop'],
                ],
                'status' => 'draft',
            ],
            [
                'name' => 'order_confirmation',
                'category' => 'UTILITY',
                'language' => 'en_US',
                'variable_type' => 'number',
                'header_type' => 'text',
                'header_text' => 'Order Confirmed',
                'is_limited_offer' => false,
                'offer_text' => null,
                'body' => 'Hi {{1}}, your order has been confirmed and is being prepared for dispatch.',
                'footer' => 'Thank you for shopping with us',
                'buttons' => [
                    ['type' => 'URL', 'text' => 'Track Order', 'value' => 'https://example.com/track'],
                    ['type' => 'QUICK_REPLY', 'text' => 'Need Help', 'value' => ''],
                ],
                'status' => 'draft',
            ],
            [
                'name' => 'appointment_reminder',
                'category' => 'UTILITY',
                'language' => 'en_US',
                'variable_type' => 'number',
                'header_type' => 'none',
                'header_text' => null,
                'is_limited_offer' => false,
                'offer_text' => null,
                'body' => 'Hello {{1}}, this is a friendly reminder for your upcoming appointment tomorrow.',
                'footer' => 'Acme Digital Studio',
                'buttons' => [
                    ['type' => 'QUICK_REPLY', 'text' => 'Confirm', 'value' => ''],
                    ['type' => 'PHONE_NUMBER', 'text' => 'Call Support', 'value' => '+919876543210'],
                ],
                'status' => 'draft',
            ],
        ];

        foreach ($templates as $tpl) {
            WhatsappTemplate::updateOrCreate(['name' => $tpl['name']], $tpl);
        }

        // 5. Dummy Logs (last 7 days) — seed only if logs table is empty
        if (WhatsappLog::count() === 0) {
            $sampleLogs = [
                [0, 'whatsapp', 'sent', 6],
                [1, 'whatsapp', 'sent', 6],
                [2, 'whatsapp', 'simulated', 5],
                [3, 'whatsapp', 'sent', 4],
                [4, 'whatsapp', 'failed', 4],
                [4, 'sms', 'simulated', 4],
                [5, 'whatsapp', 'sent', 3],
                [6, 'whatsapp', 'simulated', 3],
                [7, 'whatsapp', 'sent', 2],
                [8, 'whatsapp', 'failed', 2],
                [8, 'sms', 'sent', 2],
                [0, 'whatsapp', 'simulated', 1],
                [1, 'whatsapp', 'sent', 1],
                [2, 'whatsapp', 'sent', 0],
                [3, 'whatsapp', 'simulated', 0],
                [5, 'sms', 'simulated', 0],
            ];

            foreach ($sampleLogs as [$clientIdx, $channel, $status, $daysAgo]) {
                $client = $clients[$clientIdx];
                $ts = Carbon::now()->subDays($daysAgo)->subMinutes(rand(5, 180));

                $log = WhatsappLog::create([
                    'client_id' => $client->id,
                    'client_name' => $client->name,
                    'channel' => $channel,
                    'phone' => $client->phone,
                    'message_type' => $channel === 'sms' ? 'sms' : 'text',
                    'message' => "Hello {$client->name}, thanks for connecting with Acme Digital Studio! Here is our latest update.",
                    'provider' => 'test',
                    'status' => $status,
                    'error_message' => $status === 'failed' ? 'Number not registered on WhatsApp (demo)' : null,
                ]);

                $log->timestamps = false;
                $log->created_at = $ts;
                $log->updated_at = $ts;
                $log->save();
            }
        }
    }
}
