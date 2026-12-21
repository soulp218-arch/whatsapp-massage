<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WhatsappTemplate extends Model
{
    protected $fillable = [
        'user_id',
        'name',
        'category',
        'language',
        'variable_type',
        'header_type',
        'header_text',
        'header_media_url',
        'is_limited_offer',
        'offer_text',
        'body',
        'footer',
        'buttons',
        'status',
        'meta_template_id',
        'meta_response',
    ];

    protected function casts(): array
    {
        return [
            'is_limited_offer' => 'boolean',
            'buttons' => 'array',
        ];
    }
}
