@props(['url'])
<tr>
<td class="header">
<a href="{{ $url }}" style="display: inline-block; text-decoration: none;">
<img src="{{ asset('images/san-benito-logo-mail.png') }}" class="logo" alt="" width="48" height="48" style="display: inline-block; vertical-align: middle; border: 0; height: 48px; width: 48px;">
<span style="display: inline-block; vertical-align: middle; margin-left: 10px; color: #131a26; font-family: 'Inter Tight', 'Segoe UI', Helvetica, Arial, sans-serif; font-size: 19px; font-weight: 700;">{{ trim($slot) }}</span>
</a>
</td>
</tr>
