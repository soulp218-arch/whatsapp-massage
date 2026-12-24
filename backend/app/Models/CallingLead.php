<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CallingLead extends Model
{
    protected $fillable = [
        'user_id',
        'name',
        'phone',
        'email',
        'call_status',
        'admin_note',
        'called_by',
        'last_called_at',
    ];

    protected function casts(): array
    {
        return [
            'last_called_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function logs(): HasMany
    {
        return $this->hasMany(CallingLog::class)->latest();
    }
}
