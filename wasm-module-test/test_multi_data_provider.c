typedef unsigned int uint32_t;

volatile uint32_t shared_counter = 100;
volatile uint32_t shared_total = 1000;

uint32_t provider_get_counter(void)
{
    return shared_counter;
}

uint32_t provider_get_total(void)
{
    return shared_total;
}
