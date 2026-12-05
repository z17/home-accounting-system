<?php

Namespace Cromberg\Action;

use Cromberg\Config;
use Cromberg\Functions;
use Cromberg\Template;
use Cromberg\TemplateHelper;
use Cromberg\Urls;
use DateInterval;
use DatePeriod;
use DateTimeImmutable;

class StatsAction extends Action
{
    private $access;

    public function __construct($code)
    {
        parent::__construct();
        $this->access = $code === Config::$stats_code;
    }

    public function process()
    {
        if (!$this->access) {
            Functions::redirect(Urls::PAGE404);
        }

        $result_day = $this->processStats(
            $this->db->getLaunchStatsByDay(),
            $this->db->getUniqueLaunchStatsByDay(),
            'd.m.Y',
            'P1D'
        );
        $result_month = $this->processStats(
            $this->db->getLaunchStatsByMonth(),
            $this->db->getUniqueLaunchStatsByMonth(),
            'm.Y',
            'P1M'
        );

        $page = TemplateHelper::getPageTemplate(Template::PAGE_STATS, 'Cromberg');
        $subscribers = $this->db->getSubscriberCounts();
        $mailing = $this->db->getLatestMailingStats();
        $page = TemplateHelper::replaceKey('subscribers-active', (int) $subscribers['active'], $page);
        $page = TemplateHelper::replaceKey('subscribers-total', (int) $subscribers['total'], $page);
        $page = TemplateHelper::replaceKey('mailing-date', $mailing['queued_on'] ?? 'ещё не было', $page);
        $page = TemplateHelper::replaceKey('mailing-processed', (int) $mailing['processed'], $page);
        $page = TemplateHelper::replaceKey('mailing-pending', (int) $mailing['pending'], $page);
        $page = TemplateHelper::replaceKey('data-day', json_encode($result_day), $page);
        $page = TemplateHelper::replaceKey('data-month', json_encode($result_month), $page);
        echo $page;
    }

    private function processStats(array $launches, array $uniqueIps, string $format, string $interval): array
    {
        if (!$launches) {
            return [];
        }

        $totals = array_column($launches, 'number', 'date_str');
        $uniqueCounts = array_column($uniqueIps, 'number', 'date_str');
        $start = new DateTimeImmutable('today');
        foreach (array_keys($totals) as $date) {
            $bucket = DateTimeImmutable::createFromFormat('!' . $format, $date);
            if ($bucket < $start) {
                $start = $bucket;
            }
        }

        $period = new DatePeriod($start, new DateInterval($interval), new DateTimeImmutable('tomorrow'));
        $result = [];
        foreach ($period as $date) {
            $key = $date->format($format);
            $result[] = [
                $date->format('Y-m-d'),
                (int) ($totals[$key] ?? 0),
                (int) ($uniqueCounts[$key] ?? 0)
            ];
        }

        return $result;
    }
}
