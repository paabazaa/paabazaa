<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contact_messages', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('email', 255);
            $table->string('subject', 200)->nullable();
            $table->text('message');
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('handled_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index('created_at');
        });

        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement("alter table contact_messages add constraint contact_messages_message_len check (char_length(message) between 10 and 5000)");
        DB::statement("alter table contact_messages add constraint contact_messages_email_shape check (email ~ '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$')");
        DB::statement('alter table contact_messages alter column created_at set default now(), alter column updated_at set default now()');
        DB::statement('alter table contact_messages alter column created_at set not null, alter column updated_at set not null');
        DB::statement('create trigger trg_touch_updated_at before update on contact_messages for each row execute function touch_updated_at()');
        DB::statement('alter table contact_messages enable row level security');
        DB::unprepared("do \$\$ begin
            if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on contact_messages from anon; end if;
            if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on contact_messages from authenticated; end if;
        end \$\$");
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_messages');
    }
};
