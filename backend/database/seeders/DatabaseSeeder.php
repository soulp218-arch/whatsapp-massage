<?php

namespace Database\Seeders;

use App\Models\CallingLead;
use App\Models\CallingLog;
use App\Models\Client;
use App\Models\Plan;
use App\Models\User;
use App\Models\WhatsappLog;
use App\Models\WhatsappSetting;
use App\Models\WhatsappTemplate;
use App\Services\QuotaService;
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
        // 1. Super Admin User
        $admin = User::updateOrCreate(
            ['email' => 'admin@example.com'],
            [
                'name' => 'Super Admin',
                'role' => 'super_admin',
                'password' => Hash::make('admin123'),
            ]
        );

        // 2. Default Plans (Free Trial + Basic + Standard + Premium)
        $plansData = [
            [
                'name' => '7-Day Free Trial',
                'slug' => 'free-trial',
                'description' => 'Try WhatsApp & SMS campaigns risk-free for 7 days.',
                'price_inr' => 0,
                'yearly_price_inr' => 0,
                'duration_days' => 7,
                'total_credits' => 50,
                'daily_limit' => 10,
                'features' => [
                    '50 Total Message Credits',
                    '10 Messages / Day Limit',
                    'Excel (.xlsx) Import & Export',
                    '1-Click WhatsApp & SMS Send',
                ],
                'is_trial' => true,
                'is_active' => true,
                'sort_order' => 1,
            ],
            [
                'name' => 'Basic Plan',
                'slug' => 'basic-plan',
                'description' => 'Ideal for small businesses & startups.',
                'price_inr' => 1499,
                'yearly_price_inr' => 14390,
                'duration_days' => 30,
                'total_credits' => 1000,
                'daily_limit' => 200,
                'features' => [
                    '1,000 Message Credits / Month',
                    '200 Messages / Day Limit',
                    'Meta Approved Templates & Media Posts',
                    'Excel Import/Export + Delivery Reports',
                ],
                'is_trial' => false,
                'is_active' => true,
                'sort_order' => 2,
            ],
            [
                'name' => 'Standard Plan',
                'slug' => 'standard-plan',
                'description' => 'Best for growing teams & regular broadcasts.',
                'price_inr' => 3999,
                'yearly_price_inr' => 38390,
                'duration_days' => 30,
                'total_credits' => 4000,
                'daily_limit' => 600,
                'features' => [
                    '4,000 Message Credits / Month',
                    '600 Messages / Day Limit',
                    '300+ Background Queue Broadcasts',
                    'Normal SMS Auto-Fallback Support',
                ],
                'is_trial' => false,
                'is_active' => true,
                'sort_order' => 3,
            ],
            [
                'name' => 'Premium Plan',
                'slug' => 'premium-plan',
                'description' => 'High-volume campaigns for agencies & enterprises.',
                'price_inr' => 8999,
                'yearly_price_inr' => 86390,
                'duration_days' => 30,
                'total_credits' => 12000,
                'daily_limit' => 2000,
                'features' => [
                    '12,000 Message Credits / Month',
                    '2,000 Messages / Day Limit',
                    'Priority Background Queue',
                    'Telecalling CRM & Admin Notes Included',
                ],
                'is_trial' => false,
                'has_calling' => true,
                'is_active' => true,
                'sort_order' => 4,
            ],
            [
                'name' => 'Calling CRM Pro',
                'slug' => 'calling-crm-pro',
                'description' => 'Dedicated Telecalling Sheet, Call History & Admin Notes.',
                'price_inr' => 1999,
                'yearly_price_inr' => 19190,
                'duration_days' => 30,
                'total_credits' => 500,
                'daily_limit' => 100,
                'features' => [
                    'Unlimited Calling Sheet Excel Import',
                    'Live Call Status & Admin Notes Sync',
                    'Full Call History Timeline & Exports',
                    '500 Bonus WhatsApp Follow-Up Credits',
                ],
                'is_trial' => false,
                'has_calling' => true,
                'is_active' => true,
                'sort_order' => 5,
            ],
        ];

        foreach ($plansData as $p) {
            Plan::updateOrCreate(['slug' => $p['slug']], $p);
        }

        // 3. Demo Customer Account (with 7-Day Free Trial)
        $customer = User::updateOrCreate(
            ['email' => 'customer@example.com'],
            [
                'name' => 'Demo Customer',
                'role' => 'customer',
                'phone' => '919876543210',
                'password' => Hash::make('customer123'),
            ]
        );

        if (! $customer->activeSubscription()->exists()) {
            app(QuotaService::class)->assignFreeTrial($customer);
        }

        // 4. Default Master Settings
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

        // Backfill any unowned records to Super Admin
        Client::whereNull('user_id')->update(['user_id' => $admin->id]);
        WhatsappTemplate::whereNull('user_id')->update(['user_id' => $admin->id]);
        WhatsappLog::whereNull('user_id')->update(['user_id' => $admin->id]);

        // 5. Dummy Clients (for Super Admin & Demo Customer)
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
            $clients[] = Client::updateOrCreate(
                ['user_id' => $admin->id, 'phone' => $row['phone']],
                [...$row, 'user_id' => $admin->id]
            );
        }

        // Seed 3 clients for Demo Customer too
        foreach (array_slice($dummyClients, 0, 3) as $row) {
            Client::updateOrCreate(
                ['user_id' => $customer->id, 'phone' => $row['phone']],
                [...$row, 'user_id' => $customer->id]
            );
        }

        // 6. Dummy WhatsApp Templates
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
        ];

        foreach ($templates as $tpl) {
            WhatsappTemplate::updateOrCreate(
                ['user_id' => $admin->id, 'name' => $tpl['name']],
                [...$tpl, 'user_id' => $admin->id]
            );
        }

        // 7. Dummy Logs (last 7 days)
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
                    'user_id' => $admin->id,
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

        // 8. Sample Calling CRM Leads & History
        if (CallingLead::count() === 0) {
            $sampleCallingLeads = [
                [
                    'name' => 'Rajesh Kumar',
                    'phone' => '919811223344',
                    'email' => 'rajesh@example.com',
                    'call_status' => 'not_answered',
                    'admin_note' => 'Call not answered — retry after 5 PM',
                    'called_by' => 'Super Admin',
                    'hours_ago' => 3,
                ],
                [
                    'name' => 'Sunita Verma',
                    'phone' => '919822334455',
                    'email' => 'sunita@example.com',
                    'call_status' => 'interested',
                    'admin_note' => 'Interested in Standard Plan; requested pricing PDF on WhatsApp',
                    'called_by' => 'Super Admin',
                    'hours_ago' => 5,
                ],
                [
                    'name' => 'Mahesh Patel',
                    'phone' => '919833445566',
                    'email' => null,
                    'call_status' => 'callback',
                    'admin_note' => 'Asked for a callback tomorrow at 11:00 AM',
                    'called_by' => 'Super Admin',
                    'hours_ago' => 8,
                ],
                [
                    'name' => 'Deepika Joshi',
                    'phone' => '919844556677',
                    'email' => 'deepika@example.com',
                    'call_status' => 'busy',
                    'admin_note' => 'Number busy on another call',
                    'called_by' => 'Super Admin',
                    'hours_ago' => 12,
                ],
                [
                    'name' => 'Aakash Sharma',
                    'phone' => '919855667788',
                    'email' => 'aakash@example.com',
                    'call_status' => 'pending',
                    'admin_note' => null,
                    'called_by' => null,
                    'hours_ago' => null,
                ],
            ];

            foreach ($sampleCallingLeads as $item) {
                $calledAt = $item['hours_ago'] !== null ? Carbon::now()->subHours($item['hours_ago']) : null;
                $lead = CallingLead::create([
                    'user_id' => $customer->id,
                    'name' => $item['name'],
                    'phone' => $item['phone'],
                    'email' => $item['email'],
                    'call_status' => $item['call_status'],
                    'admin_note' => $item['admin_note'],
                    'called_by' => $item['called_by'],
                    'last_called_at' => $calledAt,
                ]);

                if ($calledAt !== null) {
                    CallingLog::create([
                        'calling_lead_id' => $lead->id,
                        'user_id' => $admin->id,
                        'updated_by_name' => 'Super Admin',
                        'status' => $item['call_status'],
                        'note' => $item['admin_note'],
                    ]);
                }
            }
        }
    }
}
