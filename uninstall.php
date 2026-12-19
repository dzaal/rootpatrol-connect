<?php
if(!defined('WP_UNINSTALL_PLUGIN'))exit;
delete_option('rootpatrol_connect_connection');

delete_option('rootpatrol_connect_features');
delete_option('rootpatrol_connect_managed');
