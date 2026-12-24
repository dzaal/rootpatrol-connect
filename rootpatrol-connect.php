<?php
/**
 * Plugin Name: RootPatrol Connect
 * Description: View your hosting provider's existing RootPatrol security and uptime results.
 * Version: 0.7.111
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Plugin URI: https://github.com/dzaal/rootpatrol-connect
 * Author: Microscience
 * Author URI: https://microscience.nl
 * License: GPL-2.0-or-later
 * Text Domain: rootpatrol-connect
 */
if (!defined('ABSPATH')) exit;
final class RootPatrol_Connect
{
    const VERSION='0.7.111';
    const OPTION='rootpatrol_connect_connection';
    const FEATURES_OPTION='rootpatrol_connect_features';
    const CAPABILITY='manage_options';
    // The RootPatrol symbol for the admin menu (assets/rootpatrol-logo.svg in the menu grey)
    const MENU_ICON='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij48ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgxMCAyMCkgc2NhbGUoLjkpIj48cGF0aCBmaWxsPSJub25lIiBzdHJva2U9IiNhN2FhYWQiIHN0cm9rZS13aWR0aD0iOSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBkPSJNOCA1MyBBNTIgNTIgMCAwIDEgMTEyIDUzIE02MCAxIFY1MiBMNDkgNjUgVjkxIE02MCAyNSBMNDQgNDEgSDMyIEwyNCA1NiBMMTAgNjQgTTQ0IDQxIFY1OCBMMjkgNjkgTDIwIDgyIE00NCA1OCBWNzUgTDM3IDg2IE02MCAyNSBMNzYgNDEgSDg4IEw5NiA1NiBMMTEwIDY0IE03NiA0MSBWNTggTDkxIDY5IEwxMDAgODIgTTc2IDU4IFY3NSBMODMgODYgTTYwIDUyIEw3MCA2NSBWODAgTDc2IDg3Ii8+PGcgZmlsbD0iI2E3YWFhZCI+PGNpcmNsZSBjeD0iMTAiIGN5PSI2NCIgcj0iOCIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iODIiIHI9IjgiLz48Y2lyY2xlIGN4PSIzNyIgY3k9Ijg2IiByPSI4Ii8+PGNpcmNsZSBjeD0iNDkiIGN5PSI5MSIgcj0iOCIvPjxjaXJjbGUgY3g9Ijc2IiBjeT0iODciIHI9IjgiLz48Y2lyY2xlIGN4PSIxMDAiIGN5PSI4MiIgcj0iOCIvPjxjaXJjbGUgY3g9IjExMCIgY3k9IjY0IiByPSI4Ii8+PC9nPjwvZz48L3N2Zz4=';
    // Server administrator view of another website (RootPatrol checks the administrator's own browser address)
    const META_GRANT='rootpatrol_connect_admin_grant';
    const META_VIEW='rootpatrol_connect_view_as';
    const META_DENIED='rootpatrol_connect_admin_denied';
    private static $pages=['overview'=>'Overview','uptime'=>'Uptime Monitor','malware'=>'Malware Scanner','wordpress'=>'WordPress','reputation'=>'Website Reputation','database'=>'Database scan','administrators'=>'Administrator Security','bots'=>'Bot Blocker','settings'=>'Settings'];
    private static $pageFeatures=['overview'=>'overview','settings'=>'settings','uptime'=>'uptime','malware'=>'malware','wordpress'=>'wordpress','reputation'=>'reputation','database'=>'database','administrators'=>'admin','bots'=>'bots'];
    public static function boot()
    {
        add_action('init',static function(){load_plugin_textdomain('rootpatrol-connect',false,dirname(plugin_basename(__FILE__)).'/languages');});
        add_action('admin_menu',[__CLASS__,'menu']);
        add_action('wp_dashboard_setup',[__CLASS__,'widget']);
        add_action('admin_enqueue_scripts',[__CLASS__,'assets']);
        add_action('wp_ajax_rootpatrol_connect_read',[__CLASS__,'ajax']);
        add_action('wp_ajax_rootpatrol_connect_shot',[__CLASS__,'shot']);
        add_action('wp_ajax_rootpatrol_connect_admin',[__CLASS__,'adminAjax']);
    }
    private static function enabledPages(): array
    {
        $features=self::cachedFeatures();$out=[];
        foreach(self::$pages as $page=>$label)if(!empty($features[self::$pageFeatures[$page]??$page]))$out[$page]=$label;
        return $out;
    }
    public static function menu()
    {
        $pages=self::enabledPages();if(!$pages)return;
        add_menu_page('RootPatrol','RootPatrol',self::CAPABILITY,'rootpatrol-connect',[__CLASS__,'page'],self::MENU_ICON,81);
        foreach($pages as $key=>$label)add_submenu_page('rootpatrol-connect',__($label,'rootpatrol-connect'),__($label,'rootpatrol-connect'),self::CAPABILITY,$key==='overview'?'rootpatrol-connect':'rootpatrol-connect-'.$key,[__CLASS__,'page']);
        if(!isset($pages['overview']))remove_submenu_page('rootpatrol-connect','rootpatrol-connect');
    }
    /** The website the current administrator views instead of this one ('' = this website) */
    private static function viewingAs(): string
    {
        if(!function_exists('get_current_user_id')||!get_current_user_id())return '';
        $v=get_user_meta(get_current_user_id(),self::META_VIEW,true);$g=get_user_meta(get_current_user_id(),self::META_GRANT,true);
        return is_string($v)&&is_string($g)&&preg_match('/^[a-z0-9.-]{1,253}$/D',$v)&&preg_match('/^[a-f0-9]{32}$/D',$g)?$v:'';
    }
    private static function cachedFeatures(): array
    {
        $out=array_fill_keys(array_values(self::$pageFeatures),false);
        if(self::viewingAs()!==''){foreach($out as $k=>$v)$out[$k]=$k!=='settings';return $out;}
        $cached=get_option(self::FEATURES_OPTION,[]);
        if(!is_array($cached))$cached=[];
        foreach($out as $key=>$value)if(array_key_exists($key,$cached))$out[$key]=filter_var($cached[$key],FILTER_VALIDATE_BOOLEAN);
        return $out;
    }
    public static function widget()
    {
        if(current_user_can(self::CAPABILITY)&&!empty(self::cachedFeatures()['uptime']))wp_add_dashboard_widget('rootpatrol-connect-widget','RootPatrol',[__CLASS__,'widgetContent']);
    }
    public static function widgetContent()
    {
        if(!current_user_can(self::CAPABILITY)||empty(self::cachedFeatures()['uptime']))return;
        echo '<div class="rpc-root" data-rpc-view="widget"><p role="status">'.esc_html__('Loading website status…','rootpatrol-connect').'</p></div>';
        echo '<p><a href="'.esc_url(admin_url('admin.php?page=rootpatrol-connect-uptime')).'">'.esc_html__('Open uptime monitor','rootpatrol-connect').'</a></p>';
    }
    public static function assets($hook)
    {
        if(!current_user_can(self::CAPABILITY)||($hook!=='index.php'&&strpos($hook,'rootpatrol-connect')===false))return;
        wp_enqueue_style('rootpatrol-connect',plugins_url('assets/connect.css',__FILE__),[],self::VERSION.'-'.(int)@filemtime(__DIR__.'/assets/connect.css'));
        $deps=[];
        if(strpos($hook,'rootpatrol-connect-bots')!==false){
            wp_enqueue_script('rootpatrol-connect-world-map',plugins_url('assets/world-map.js',__FILE__),[],self::VERSION.'-'.(int)@filemtime(__DIR__.'/assets/world-map.js'),true);
            $deps[]='rootpatrol-connect-world-map';
            // The animation, built from the RootPatrol panel (wordpress/tools/build-orbit.cjs)
            wp_enqueue_style('rootpatrol-connect-orbit',plugins_url('assets/orbit.css',__FILE__),['rootpatrol-connect'],self::VERSION.'-'.(int)@filemtime(__DIR__.'/assets/orbit.css'));
            wp_enqueue_script('rootpatrol-connect-orbit',plugins_url('assets/orbit.js',__FILE__),[],self::VERSION.'-'.(int)@filemtime(__DIR__.'/assets/orbit.js'),true);
            $deps[]='rootpatrol-connect-orbit';
        }
        wp_enqueue_script('rootpatrol-connect',plugins_url('assets/connect.js',__FILE__),$deps,self::VERSION.'-'.(int)@filemtime(__DIR__.'/assets/connect.js'),true);
        $urls=[];foreach(self::enabledPages() as $key=>$label)$urls[$key]=admin_url('admin.php?page='.($key==='overview'?'rootpatrol-connect':'rootpatrol-connect-'.$key));
        wp_localize_script('rootpatrol-connect','RootPatrolConnect',['strings'=>self::strings(),'locale'=>str_replace('_','-',get_user_locale()),'features'=>self::cachedFeatures(),'uptimeUrl'=>$urls['uptime']??'','malwareUrl'=>$urls['malware']??'','urls'=>$urls,'flags'=>plugins_url('assets/flags/',__FILE__),'viewingAs'=>self::viewingAs(),'adminSwitch'=>!get_user_meta(get_current_user_id(),self::META_DENIED,true)||(int)get_user_meta(get_current_user_id(),self::META_DENIED,true)<time()-3600,'ajax'=>admin_url('admin-ajax.php'),'nonce'=>wp_create_nonce('rootpatrol_connect_read'),'labels'=>['loading'=>__('Loading website status…','rootpatrol-connect'),'unavailable'=>__('Website data is unavailable. Contact your hosting provider.','rootpatrol-connect')]]);
    }
    public static function page()
    {
        if(!current_user_can(self::CAPABILITY))wp_die(esc_html__('Access denied','rootpatrol-connect'));
        $slug=isset($_GET['page'])?sanitize_key(wp_unslash($_GET['page'])):'rootpatrol-connect';
        $enabled=self::enabledPages();
        $key=$slug==='rootpatrol-connect'?(array_key_first($enabled)??''):str_replace('rootpatrol-connect-','',$slug);
        if(!isset($enabled[$key]))wp_die(esc_html__('Your hosting provider has not enabled this page.','rootpatrol-connect'),'', ['response'=>403]);
        echo '<div class="wrap rpc-page"><h1 class="rpc-title"><img class="rpc-logo" src="'.esc_url(plugins_url('assets/rootpatrol-logo.svg',__FILE__)).'" alt="" width="30" height="30">RootPatrol '.esc_html(self::VERSION).' · '.esc_html(__(self::$pages[$key],'rootpatrol-connect')).'</h1>';
        $descriptions=['overview'=>'Security, uptime and reputation at a glance from your hosting provider.','uptime'=>'Availability, response times and incidents from your existing website monitoring.','malware'=>'Malware scan results, severity breakdown and findings per scanner from your hosting provider.','wordpress'=>'WordPress core integrity, plugin checksums, security measures and startup checks.','reputation'=>'Vendor blocklist checks, review instructions and reputation history.','database'=>'Database health, storage composition and cleanup estimates from RootPatrol.','administrators'=>'Administrator account changes and breach monitoring from RootPatrol.','bots'=>'Live bot activity, client breakdown, blocked bot summary and origin maps from RootPatrol.','settings'=>'Read-only connection details for RootPatrol monitoring.'];
        $description=$descriptions[$key]??'Security and uptime measurements from your hosting provider.';
        echo '<p>'.esc_html(__($description,'rootpatrol-connect')).'</p>';
        echo '<div class="rpc-root" data-rpc-view="'.esc_attr($key).'"><p role="status">'.esc_html__('Loading website status…','rootpatrol-connect').'</p></div></div>';
    }
    private static function strings()
    {
        $keys=json_decode((string)file_get_contents(__DIR__.'/languages/strings.json'),true);$out=[];
        foreach(is_array($keys)?$keys:[] as $text)$out[$text]=__($text,'rootpatrol-connect');
        return $out;
    }
    public static function connection()
    {
        if(is_multisite())throw new RuntimeException('WordPress multisite is not supported by this pilot.');
        $c=get_option(self::OPTION,[]);
        if(!is_array($c)||!isset($c['endpoint'],$c['token'],$c['website_url'])||!is_string($c['endpoint'])||!is_string($c['token'])||!is_string($c['website_url']))throw new RuntimeException('Ask your hosting provider to connect this website.');
        $url=wp_parse_url($c['endpoint']);
        if(!$url||($url['scheme']??'')!=='https'||empty($url['host'])||isset($url['user'])||isset($url['pass'])||isset($url['query'])||isset($url['fragment'])||($url['path']??'')!=='/modules/rootpatrol/public/customer-api.php'||!in_array($url['port']??443,[443,8443],true)||!preg_match('/^[a-f0-9]{24}\.[a-f0-9]{64}$/D',$c['token']))throw new RuntimeException('The hosting connection is invalid.');
        if(untrailingslashit(home_url('/'))!==untrailingslashit($c['website_url']))throw new RuntimeException('The connection belongs to another website URL.');
        if(isset($c['canonical_website'])&&(!is_string($c['canonical_website'])||!filter_var($c['canonical_website'],FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME)||strpos($c['canonical_website'],'.')===false))throw new RuntimeException('The hosting connection is invalid.');
        return $c;
    }
    /** An incident screenshot (WebP) from RootPatrol: the same capability and nonce as the report, only this website's pictures */
    public static function shot()
    {
        if(!current_user_can(self::CAPABILITY)){status_header(403);exit;}
        check_ajax_referer('rootpatrol_connect_read','nonce');
        $id=isset($_GET['id'])&&is_string($_GET['id'])?$_GET['id']:'';$size=isset($_GET['size'])&&$_GET['size']==='full'?'full':'thumb';
        if(!preg_match('/^[a-f0-9]{16}$/D',$id)){status_header(404);exit;}
        try{$c=self::connection();}catch(Throwable $e){status_header(503);exit;}
        $r=wp_remote_get($c['endpoint'].'?shot='.$id.'&size='.$size,['headers'=>['Authorization'=>'Bearer '.$c['token'],'Accept'=>'image/webp'],'timeout'=>15,'redirection'=>0,'sslverify'=>true,'limit_response_size'=>2097152,'cookies'=>[]]);
        $body=is_wp_error($r)?'':(string)wp_remote_retrieve_body($r);
        if(is_wp_error($r)||wp_remote_retrieve_response_code($r)!==200||strpos((string)wp_remote_retrieve_header($r,'content-type'),'image/webp')!==0||substr($body,0,4)!=='RIFF'||substr($body,8,4)!=='WEBP'){status_header(404);exit;}
        header_remove('Expires');header_remove('Pragma');
        header('Content-Type: image/webp');header('Cache-Control: private, max-age=86400');header('X-Content-Type-Options: nosniff');header('Content-Length: '.strlen($body));
        echo $body;exit;
    }
    /**
     * The website switch for the server administrator. challenge: RootPatrol gives a one-time code that the browser
     * claims directly at RootPatrol (which checks the browser's own address against its trusted admin IPs);
     * sites: the websites in Plesk; select: the website to view ('' = this website); denied: the claim failed.
     */
    public static function adminAjax()
    {
        if(!current_user_can(self::CAPABILITY))wp_send_json_error(['message'=>__('Access denied','rootpatrol-connect')],403);
        check_ajax_referer('rootpatrol_connect_read','nonce');
        if(($_SERVER['REQUEST_METHOD']??'')!=='POST')wp_send_json_error([],405);
        $op=isset($_POST['op'])&&is_string($_POST['op'])?sanitize_key(wp_unslash($_POST['op'])):'';$uid=get_current_user_id();
        try{
            $c=self::connection();
            if($op==='select'){
                $site=isset($_POST['site'])&&is_string($_POST['site'])?strtolower(trim(wp_unslash($_POST['site']))):'';
                if($site===''){delete_user_meta($uid,self::META_VIEW);wp_send_json_success(['site'=>'']);}
                if(!preg_match('/^[a-z0-9.-]{1,253}$/D',$site)||!preg_match('/^[a-f0-9]{32}$/D',(string)get_user_meta($uid,self::META_GRANT,true)))throw new RuntimeException('access_denied');
                update_user_meta($uid,self::META_VIEW,$site);wp_send_json_success(['site'=>$site]);
            }
            if($op==='denied'){update_user_meta($uid,self::META_DENIED,time());delete_user_meta($uid,self::META_GRANT);delete_user_meta($uid,self::META_VIEW);wp_send_json_success([]);}
            if($op==='challenge'){
                $j=self::api($c,'admin=challenge');$id=is_string($j['challenge']??null)?$j['challenge']:'';
                if(!preg_match('/^[a-f0-9]{32}$/D',$id))throw new RuntimeException('api_unavailable');
                update_user_meta($uid,self::META_GRANT,$id);delete_user_meta($uid,self::META_DENIED);
                wp_send_json_success(['claim'=>$c['endpoint'].'?claim='.$id]);
            }
            if($op==='sites'){
                $g=(string)get_user_meta($uid,self::META_GRANT,true);
                if(!preg_match('/^[a-f0-9]{32}$/D',$g))wp_send_json_error(['code'=>'no_grant'],403);
                $j=self::api($c,'admin=sites&grant='.$g);
                $sites=array_values(array_filter(is_array($j['sites']??null)?$j['sites']:[],static fn($n)=>is_string($n)&&preg_match('/^[a-z0-9.-]{1,253}$/D',$n)));
                $counts=[];$c12=[];foreach($sites as $n){$counts[$n]=max(0,(int)($j['counts'][$n]??0));if(isset($j['counts_12h'][$n]))$c12[$n]=max(0,(int)$j['counts_12h'][$n]);}
                wp_send_json_success(['sites'=>$sites,'counts'=>$counts]+($c12?['counts_12h'=>$c12]:[])+['current'=>self::viewingAs(),'own'=>strtolower($c['canonical_website']??(string)wp_parse_url($c['website_url'],PHP_URL_HOST))]);
            }
            wp_send_json_error([],400);
        }catch(Throwable $e){
            if($e->getMessage()==='access_denied'){delete_user_meta($uid,self::META_GRANT);delete_user_meta($uid,self::META_VIEW);wp_send_json_error(['code'=>'no_grant'],403);}
            wp_send_json_error(['code'=>'unavailable'],503);
        }
    }
    private static function api(array $c,string $query): array
    {
        $r=wp_remote_get($c['endpoint'].'?'.$query,['headers'=>['Authorization'=>'Bearer '.$c['token'],'Accept'=>'application/json'],'timeout'=>15,'redirection'=>0,'sslverify'=>true,'limit_response_size'=>524288,'cookies'=>[]]);
        if(is_wp_error($r))throw new RuntimeException('api_unavailable');
        $code=wp_remote_retrieve_response_code($r);if($code===403)throw new RuntimeException('access_denied');if($code!==200)throw new RuntimeException('api_unavailable');
        $j=json_decode(wp_remote_retrieve_body($r),true);if(!is_array($j)||($j['schema']??0)!==1)throw new RuntimeException('api_unavailable');
        return $j;
    }
    public static function ajax()
    {
        if(!current_user_can(self::CAPABILITY))wp_send_json_error(['message'=>__('Access denied','rootpatrol-connect')],403);
        check_ajax_referer('rootpatrol_connect_read','nonce');
        if(($_SERVER['REQUEST_METHOD']??'')!=='POST')wp_send_json_error(['message'=>__('Access denied','rootpatrol-connect')],405);
        $view=isset($_POST['view'])&&is_string($_POST['view'])?sanitize_key(wp_unslash($_POST['view'])):'';
        if($view==='widget')$view='uptime';
        $enabled=self::enabledPages();
        if($view==='')$view=array_key_first($enabled)??'';
        if(!isset($enabled[$view]))wp_send_json_error(['message'=>__('Your hosting provider has not enabled this page.','rootpatrol-connect')],403);
        $reference='';
        try{
            $day=isset($_POST['day'])?$_POST['day']:'';
            if(!is_string($day)||($day!==''&&!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day)))throw new RuntimeException('Invalid calendar day.');
            $qs=[];if($day!=='')$qs[]='day='.rawurlencode($day);
            $c=self::connection();
            $as=self::viewingAs();
            if($as!=='')$qs=array_merge(['as='.$as,'grant='.get_user_meta(get_current_user_id(),self::META_GRANT,true)],$qs);
            $r=wp_remote_get($c['endpoint'].($qs?'?'.implode('&',$qs):''),['headers'=>['Authorization'=>'Bearer '.$c['token'],'Accept'=>'application/json'],'timeout'=>15,'redirection'=>0,'sslverify'=>true,'limit_response_size'=>524288,'cookies'=>[]]);
            if(is_wp_error($r))throw new RuntimeException('api_unavailable');
            if(wp_remote_retrieve_response_code($r)!==200){
                $failure=json_decode(wp_remote_retrieve_body($r),true);
                $reason=is_array($failure)?($failure['code']??''):'';
                $candidate=is_array($failure)?($failure['request_id']??''):'';$reference=is_string($candidate)&&preg_match('/^[a-f0-9]{16}$/D',$candidate)?$candidate:'';
                if($as!==''&&wp_remote_retrieve_response_code($r)===403){delete_user_meta(get_current_user_id(),self::META_GRANT);delete_user_meta(get_current_user_id(),self::META_VIEW);}
                $known=['access_denied','monitoring_disabled','rate_limited','internal_backend_error'];
                throw new RuntimeException(in_array($reason,$known,true)?$reason:(wp_remote_retrieve_response_code($r)===403?'access_denied':'api_unavailable'));
            }
            $data=json_decode(wp_remote_retrieve_body($r),true);
            $expected=$as!==''?$as:strtolower($c['canonical_website']??(string)wp_parse_url($c['website_url'],PHP_URL_HOST));
            if(!is_array($data)||($data['schema']??0)!==1||($data['website']??'')!==$expected||!isset($data['uptime'],$data['security']))throw new RuntimeException('Website data is unavailable. Contact your hosting provider.');
            if($day!==''&&($data['uptime']['selected_day']['date']??'')!==$day)throw new RuntimeException('Website data is unavailable. Contact your hosting provider.');
            if($as===''&&is_array($data['features']??null))update_option(self::FEATURES_OPTION,$data['features'],false);
            nocache_headers();wp_send_json_success($data);
        }catch(Throwable $e){
            $safe=['WordPress multisite is not supported by this pilot.','Ask your hosting provider to connect this website.','The hosting connection is invalid.','The connection belongs to another website URL.'];
            $messages=['api_unavailable'=>'The hosting connection is temporarily unavailable. Please try again later.',
                'access_denied'=>'This website connection is no longer authorized. Ask your hosting provider to reconnect this website.',
                'monitoring_disabled'=>'Your hosting provider has disabled access to website monitoring.',
                'rate_limited'=>'Too many requests. Please wait a minute and try again.',
                'internal_backend_error'=>'Website data could not be loaded due to a hosting service error. Please contact your hosting provider.'];
            $reason=$e->getMessage();$message=$messages[$reason]??(in_array($reason,$safe,true)?$reason:'Website data is unavailable. Contact your hosting provider.');
            nocache_headers();wp_send_json_error(['message'=>__($message,'rootpatrol-connect'),'code'=>isset($messages[$reason])?$reason:'connection_error','reference'=>$reference],503);
        }
    }
}
RootPatrol_Connect::boot();
